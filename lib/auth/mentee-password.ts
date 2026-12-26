import { createHash, randomBytes } from "crypto"
import bcrypt from "bcryptjs"
import { and, eq, gt, isNull } from "drizzle-orm"
import { bookings, db, menteeAccessCodes, menteeAccessSessions, pageEvents, profiles } from "@/lib/db"
import { sendEmail } from "@/lib/email"
import { passwordLinkEmail } from "@/lib/email-templates"
import { SITE_URL } from "@/lib/site"
import { ensureProfileForMenteeEmail } from "@/lib/utils/mentee-resume"
import { getVisitorHash } from "@/lib/utils/tool-rate-limit"

const BCRYPT_ROUNDS = 12

const LINK_TTL_MINUTES = 60
const LINK_RATE_LIMIT_SECONDS = 60

const LOGIN_WINDOW_MINUTES = 15
const MAX_LOGIN_FAILURES = 10
const LOGIN_FAILURE_EVENT = "login_failure"

const UUID_PATTERN = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

function sha256(value: string) {
  return createHash("sha256").update(value).digest("hex")
}

function minutesAgo(minutes: number) {
  return new Date(Date.now() - minutes * 60 * 1000)
}

// -----------------------------------------------------------------------------
// Login
// -----------------------------------------------------------------------------

let dummyHash: Promise<string> | null = null

export async function verifyMenteePassword(email: string, password: string): Promise<boolean> {
  const [profile] = await db
    .select({ passwordHash: profiles.passwordHash })
    .from(profiles)
    .where(eq(profiles.email, email))
    .limit(1)

  if (!profile?.passwordHash) {
    // Compara mesmo sem conta, para o tempo de resposta não revelar se ela existe.
    dummyHash ??= bcrypt.hash(randomBytes(16).toString("hex"), BCRYPT_ROUNDS)
    await bcrypt.compare(password, await dummyHash)
    return false
  }

  return bcrypt.compare(password, profile.passwordHash)
}

function loginFailureTarget(email: string) {
  return `mentee_login:${sha256(email).substring(0, 16)}`
}

export async function isLoginBlocked(request: Request, email: string): Promise<boolean> {
  const failures = await db
    .select({ id: pageEvents.id })
    .from(pageEvents)
    .where(
      and(
        eq(pageEvents.eventType, LOGIN_FAILURE_EVENT),
        eq(pageEvents.target, loginFailureTarget(email)),
        eq(pageEvents.visitorHash, getVisitorHash(request)),
        gt(pageEvents.createdAt, minutesAgo(LOGIN_WINDOW_MINUTES)),
      ),
    )
    .limit(MAX_LOGIN_FAILURES)
  return failures.length >= MAX_LOGIN_FAILURES
}

export async function recordLoginFailure(request: Request, email: string) {
  await db.insert(pageEvents).values({
    path: "/minhas-mentorias",
    eventType: LOGIN_FAILURE_EVENT,
    target: loginFailureTarget(email),
    visitorHash: getVisitorHash(request),
  })
}

// -----------------------------------------------------------------------------
// Link para criar ou redefinir a senha
// -----------------------------------------------------------------------------

async function isKnownEmail(email: string): Promise<boolean> {
  const [profile] = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.email, email))
    .limit(1)
  if (profile) return true

  const [booking] = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(eq(bookings.guestEmail, email))
    .limit(1)
  return Boolean(booking)
}

/** Gera o link de uso único. `next` é o caminho aberto depois de salvar a senha. */
export async function createPasswordLink(params: {
  email: string
  requestUrl: string
  minutesValid: number
  next?: string | null
}): Promise<string> {
  const { email, requestUrl, minutesValid, next } = params
  const secret = randomBytes(32).toString("base64url")
  const [row] = await db
    .insert(menteeAccessCodes)
    .values({
      email,
      codeHash: sha256(secret),
      expiresAt: new Date(Date.now() + minutesValid * 60 * 1000),
    })
    .returning({ id: menteeAccessCodes.id })

  const isDev = process.env.NODE_ENV === "development"
  const baseUrl = isDev ? new URL(requestUrl).origin : SITE_URL
  // No fragmento (#), o token não chega a logs de servidor nem ao header Referer.
  const nextParam = next ? `&next=${encodeURIComponent(next)}` : ""
  const link = `${baseUrl}/minhas-mentorias/redefinir-senha#token=${row.id}.${secret}${nextParam}`

  if (isDev) console.info("[minhas-mentorias] Link de senha (dev):", link)
  return link
}

/** Envia o link, se o e-mail tiver cadastro ou mentoria. Máximo de 1 por minuto. */
export async function sendPasswordLink(email: string, requestUrl: string, next?: string | null) {
  const [recent] = await db
    .select({ id: menteeAccessCodes.id })
    .from(menteeAccessCodes)
    .where(
      and(
        eq(menteeAccessCodes.email, email),
        isNull(menteeAccessCodes.usedAt),
        gt(menteeAccessCodes.createdAt, minutesAgo(LINK_RATE_LIMIT_SECONDS / 60)),
      ),
    )
    .limit(1)
  if (recent || !(await isKnownEmail(email))) return

  const link = await createPasswordLink({
    email,
    requestUrl,
    minutesValid: LINK_TTL_MINUTES,
    next,
  })
  const { subject, html } = passwordLinkEmail({ link, minutesValid: LINK_TTL_MINUTES })
  await sendEmail({ to: email, subject, html })
}

/**
 * Consome o link (uso único) e grava a nova senha, encerrando as sessões abertas.
 * Retorna o e-mail da conta, ou null quando o link é inválido, usado ou expirado.
 */
export async function resetMenteePassword(token: string, password: string): Promise<string | null> {
  const [id, secret] = token.split(".")
  if (!secret || !UUID_PATTERN.test(id)) return null

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)

  const [link] = await db
    .update(menteeAccessCodes)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(menteeAccessCodes.id, id),
        eq(menteeAccessCodes.codeHash, sha256(secret)),
        isNull(menteeAccessCodes.usedAt),
        gt(menteeAccessCodes.expiresAt, new Date()),
      ),
    )
    .returning({ email: menteeAccessCodes.email })
  if (!link) return null

  const profile = await ensureProfileForMenteeEmail(link.email)
  await db
    .update(profiles)
    .set({ passwordHash, updatedAt: new Date() })
    .where(eq(profiles.id, profile.id))

  await db.delete(menteeAccessSessions).where(eq(menteeAccessSessions.email, link.email))
  await db
    .update(menteeAccessCodes)
    .set({ usedAt: new Date() })
    .where(and(eq(menteeAccessCodes.email, link.email), isNull(menteeAccessCodes.usedAt)))

  return link.email
}
