import { and, desc, eq, inArray, ne } from "drizzle-orm"
import {
  bookingDrafts,
  bookings,
  db,
  mentoringSlots,
  mentoringTopics,
  opportunityResumes,
  profiles,
  type BookingDraft,
} from "@/lib/db"
import { hasBookingConflict, normalizeBookingTime } from "@/lib/db/booking-conflicts"
import { ensureMenteeProfile } from "@/lib/db/mentees"
import { listTopicMentorIds } from "@/lib/db/topics"
import { ORIGIN_LABELS, type BookingAnswers } from "@/lib/booking/answers-schema"
import { findCatalogTopic } from "@/lib/booking/topic-catalog"
import { getMissingExtras, parseTopicExtras, type TopicExtra } from "@/lib/booking/topic-extras"
import { getRequestLimit, requestLimitMessage } from "@/lib/booking/request-limit"
import { getDefaultMentorId } from "@/lib/utils/auth"

/** Tempo em que o horário fica reservado para um rascunho. */
export const DRAFT_HOLD_MS = 24 * 60 * 60 * 1000

export type BookingRequestErrorCode = "limit" | "slot_taken" | "materials" | "extras"

export class BookingRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: BookingRequestErrorCode,
  ) {
    super(message)
    this.name = "BookingRequestError"
  }
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isPersistedId(id: string | undefined): id is string {
  return Boolean(id && UUID_PATTERN.test(id))
}

async function findSlotMentorId(slotId: string | undefined) {
  if (!isPersistedId(slotId)) return null
  const [slot] = await db
    .select({ mentorId: mentoringSlots.mentorId })
    .from(mentoringSlots)
    .where(eq(mentoringSlots.id, slotId))
    .limit(1)
  return slot?.mentorId ?? null
}

/**
 * Resolve o mentor do agendamento e garante que o slot é dele e que ele atende o tema.
 * Ordem: mentorId enviado → mentor do slot → mentor do tema → mentor padrão.
 */
async function resolveBookingMentor(
  data: Pick<BookingAnswers, "mentorId" | "slotId" | "topicId">,
): Promise<string> {
  const [slotMentorId, topicMentorIds] = await Promise.all([
    findSlotMentorId(data.slotId),
    // null: tema de reserva do wizard, que não existe no banco.
    isPersistedId(data.topicId) ? listTopicMentorIds(data.topicId) : null,
  ])

  if (topicMentorIds?.length === 0) {
    throw new BookingRequestError("Este tema nao esta mais disponivel. Escolha outro.", 400)
  }

  const mentorId =
    data.mentorId || slotMentorId || topicMentorIds?.[0] || (await getDefaultMentorId())

  if (slotMentorId && slotMentorId !== mentorId) {
    throw new BookingRequestError("Horario nao pertence ao mentor escolhido", 400)
  }
  if (topicMentorIds && !topicMentorIds.includes(mentorId)) {
    throw new BookingRequestError("Tema nao pertence ao mentor escolhido", 400)
  }

  return mentorId
}

/** Nome e WhatsApp de quem já passou pela plataforma, ou null se o e-mail é novo. */
async function findReturningContact(email: string) {
  const [profile] = await db.select().from(profiles).where(eq(profiles.email, email)).limit(1)
  const [latestBooking] = await db
    .select({ guestName: bookings.guestName, guestWhatsapp: bookings.guestWhatsapp })
    .from(bookings)
    .where(eq(bookings.guestEmail, email))
    .orderBy(desc(bookings.createdAt))
    .limit(1)

  if (!profile && !latestBooking) return null

  return {
    name:
      profile?.fullName?.trim() ||
      latestBooking?.guestName?.trim() ||
      email.split("@")[0] ||
      "Mentorado",
    whatsapp: profile?.whatsapp?.trim() || latestBooking?.guestWhatsapp?.trim() || "",
  }
}

async function resolveContact(answers: BookingAnswers) {
  if (!answers.isReturningMentee) {
    return { name: answers.name || answers.email, whatsapp: answers.whatsapp || "" }
  }
  const contact = await findReturningContact(answers.email)
  if (!contact) {
    throw new BookingRequestError("Nao encontramos mentoria anterior para este email.", 404)
  }
  return contact
}

async function assertCanRequest(profileId: string) {
  const limit = await getRequestLimit(profileId)
  if (!limit.allowed) {
    throw new BookingRequestError(requestLimitMessage(limit), 403, "limit")
  }
}

async function assertSlotIsFree(answers: BookingAnswers, mentorId: string, profileId: string) {
  const taken = await hasBookingConflict({
    sessionDate: answers.sessionDate,
    startTime: answers.time,
    mentorId,
    respectHolds: true,
    holderProfileId: profileId,
  })
  if (taken) {
    throw new BookingRequestError(
      "Este horario acabou de ficar indisponivel. Escolha outro horario.",
      409,
      "slot_taken",
    )
  }
}

export async function getBookingDraft(id: string): Promise<BookingDraft | null> {
  if (!UUID_PATTERN.test(id)) return null
  const [draft] = await db.select().from(bookingDrafts).where(eq(bookingDrafts.id, id)).limit(1)
  return draft ?? null
}

/** Rascunho mais recente do e-mail (sessão de Minhas Mentorias). */
export async function getLatestDraftByEmail(email: string): Promise<BookingDraft | null> {
  const [draft] = await db
    .select()
    .from(bookingDrafts)
    .where(eq(bookingDrafts.email, email.trim().toLowerCase()))
    .orderBy(desc(bookingDrafts.updatedAt))
    .limit(1)
  return draft ?? null
}

export async function deleteBookingDraft(id: string) {
  await db.delete(bookingDrafts).where(eq(bookingDrafts.id, id))
}

/**
 * Cria ou atualiza o rascunho e reserva o horário por 24h. `current` só pode vir de
 * um acesso já autorizado (token ou sessão): sem ele, cria outro rascunho em vez de
 * alterar o que existir para o mesmo e-mail.
 */
export async function saveBookingDraft(
  answers: BookingAnswers,
  current: BookingDraft | null,
): Promise<BookingDraft> {
  const mentorId = await resolveBookingMentor(answers)
  const contact = await resolveContact(answers)

  const profile = await ensureMenteeProfile({
    email: answers.email,
    fullName: contact.name,
    whatsapp: contact.whatsapp || null,
    originCategory: answers.originCategory || null,
    originDescription: answers.originDescription || null,
    updateOriginIfMissing: Boolean(answers.originCategory),
  })

  await assertCanRequest(profile.id)
  await assertSlotIsFree(answers, mentorId, profile.id)

  const now = new Date()
  const startTime = normalizeBookingTime(answers.time)
  const sessionDate = answers.sessionDate ?? null
  // Salvar de novo o mesmo horário não renova uma reserva ainda válida.
  const keepsHold =
    current?.holdUntil &&
    current.holdUntil > now &&
    current.mentorId === mentorId &&
    current.sessionDate === sessionDate &&
    current.startTime === startTime
  const holdUntil = !sessionDate
    ? null
    : keepsHold
      ? current.holdUntil
      : new Date(now.getTime() + DRAFT_HOLD_MS)

  // Cada mentorado reserva um horário por vez: o do rascunho mais recente.
  await db
    .update(bookingDrafts)
    .set({ holdUntil: null })
    .where(eq(bookingDrafts.profileId, profile.id))

  const values = {
    profileId: profile.id,
    email: answers.email,
    answers,
    mentorId,
    sessionDate,
    startTime,
    holdUntil,
    topicContext: answers.topicContext ?? null,
    updatedAt: now,
  }

  if (current && current.profileId === profile.id) {
    const [updated] = await db
      .update(bookingDrafts)
      .set(values)
      .where(eq(bookingDrafts.id, current.id))
      .returning()
    if (updated) return updated
  } else if (current) {
    // Trocou o e-mail: o rascunho anterior era desta mesma pessoa.
    await deleteBookingDraft(current.id)
  }

  const [created] = await db.insert(bookingDrafts).values(values).returning()
  return created
}

/** O que o admin configurou para a solicitação deste tema. */
export async function getTopicForm(
  answers: Pick<BookingAnswers, "topicId" | "topic">,
): Promise<{ requiresMaterials: boolean; extras: TopicExtra[] }> {
  if (isPersistedId(answers.topicId)) {
    const [topic] = await db
      .select({
        requiresMaterials: mentoringTopics.requiresMaterials,
        extras: mentoringTopics.extras,
      })
      .from(mentoringTopics)
      .where(eq(mentoringTopics.id, answers.topicId))
      .limit(1)
    if (topic) {
      return {
        requiresMaterials: topic.requiresMaterials,
        extras: parseTopicExtras(topic.extras),
      }
    }
  }
  // Tema de reserva do wizard, usado quando /api/topics falha.
  const catalogTopic = findCatalogTopic(answers.topic)
  return {
    requiresMaterials: catalogTopic?.requiresMaterials ?? true,
    extras: catalogTopic?.extras ?? [],
  }
}

async function findMissing(draft: BookingDraft) {
  const { requiresMaterials, extras } = await getTopicForm(draft.answers)
  return {
    extras,
    materials: requiresMaterials
      ? [
          ...(draft.resumeId ? [] : ["currículo"]),
          ...(draft.linkedinUrl ? [] : ["LinkedIn"]),
        ]
      : [],
    answers: getMissingExtras(extras, draft.topicContext).map((extra) => extra.label),
  }
}

/** O que falta para o rascunho poder ser enviado, conforme o tema. */
export async function getMissingItems(draft: BookingDraft): Promise<string[]> {
  const missing = await findMissing(draft)
  return [...missing.materials, ...missing.answers]
}

async function cancelReplacedRequests(booking: {
  id: string
  menteeId: string
  mentorId: string
  topicId: string
}) {
  // Cancela em vez de apagar: a solicitação anterior continua contando no limite.
  const replaced = await db
    .update(bookings)
    .set({ status: "cancelled", updatedAt: new Date() })
    .where(
      and(
        eq(bookings.menteeId, booking.menteeId),
        eq(bookings.topicId, booking.topicId),
        // O mesmo tema pode estar marcado com outro mentor.
        eq(bookings.mentorId, booking.mentorId),
        eq(bookings.bookingType, "free"),
        inArray(bookings.status, ["pending", "confirmed", "scheduled"]),
        ne(bookings.id, booking.id),
      ),
    )
    .returning({ id: bookings.id, googleEventId: bookings.googleEventId })

  for (const { id, googleEventId } of replaced) {
    if (!googleEventId) continue
    const { deleteCalendarEvent } = await import("@/lib/google-calendar")
    await deleteCalendarEvent({ mentorId: booking.mentorId, eventId: googleEventId })
    await db
      .update(bookings)
      .set({ googleEventId: null, googleMeetUrl: null })
      .where(eq(bookings.id, id))
  }
}

/** Envia o rascunho: confere materiais, limite e horário e cria a mentoria. */
export async function submitBookingDraft(draft: BookingDraft) {
  const { answers } = draft

  const missing = await findMissing(draft)
  if (missing.materials.length > 0) {
    throw new BookingRequestError(
      `Para solicitar a mentoria, envie: ${missing.materials.join(" e ")}.`,
      400,
      "materials",
    )
  }
  if (missing.answers.length > 0) {
    throw new BookingRequestError(
      `Para solicitar a mentoria, responda: ${missing.answers.join(", ")}.`,
      400,
      "extras",
    )
  }
  // Só o que o tema pede hoje: o admin pode ter removido campos desde o rascunho.
  const topicContext = Object.fromEntries(
    missing.extras.flatMap(({ id }) => {
      const value = draft.topicContext?.[id]?.trim()
      return value ? [[id, value]] : []
    }),
  )

  const mentorId = await resolveBookingMentor(answers)
  const contact = await resolveContact(answers)
  await assertCanRequest(draft.profileId)
  await assertSlotIsFree(answers, mentorId, draft.profileId)

  // Apagar o rascunho é o que garante um único envio em cliques simultâneos.
  const [claimed] = await db
    .delete(bookingDrafts)
    .where(eq(bookingDrafts.id, draft.id))
    .returning()
  if (!claimed) throw new BookingRequestError("Esta solicitação já foi enviada.", 409)

  const originNotes = answers.isReturningMentee
    ? "Mentorado recorrente"
    : answers.originCategory
      ? `Origem: ${ORIGIN_LABELS[answers.originCategory]}${answers.originDescription ? ` - ${answers.originDescription}` : ""}`
      : null
  const topicId = isPersistedId(answers.topicId) ? answers.topicId : null

  let bookingId: string
  try {
    const [created] = await db
      .insert(bookings)
      .values({
        mentorId,
        menteeId: draft.profileId,
        guestName: contact.name,
        guestEmail: draft.email,
        guestWhatsapp: contact.whatsapp,
        slotId: isPersistedId(answers.slotId) ? answers.slotId : null,
        topicId,
        sessionDate: answers.sessionDate ?? null,
        startTime: normalizeBookingTime(answers.time),
        bookingType: "free",
        status: "pending",
        requestedAt: new Date(),
        menteeStage: answers.menteeStage,
        menteeGoal: answers.menteeGoal || null,
        topicContext: Object.keys(topicContext).length > 0 ? topicContext : null,
        originCategory: answers.originCategory ?? null,
        originDescription: answers.originDescription || null,
        resumeId: draft.resumeId,
        linkedinUrl: draft.linkedinUrl,
        githubUrl: draft.githubUrl,
        portfolioUrl: draft.portfolioUrl,
        notes: [
          `Tema: ${answers.topic}`,
          `Dia: ${answers.day}`,
          `Horario: ${answers.time}`,
          originNotes,
        ]
          .filter(Boolean)
          .join(" | "),
      })
      .returning({ id: bookings.id })
    bookingId = created.id
  } catch (error) {
    await db.insert(bookingDrafts).values(claimed)
    throw error
  }

  if (topicId) {
    await cancelReplacedRequests({
      id: bookingId,
      menteeId: draft.profileId,
      mentorId,
      topicId,
    }).catch((error) => {
      console.error("[booking] Erro ao cancelar solicitacao anterior (non-blocking):", error)
    })
  }

  return { bookingId, mentorId, contact, originNotes }
}

/** Dados que o wizard precisa para continuar o rascunho. */
export async function describeBookingDraft(draft: BookingDraft, isOwner: boolean) {
  const resumeRows =
    isOwner || draft.resumeId
      ? await db
          .select({
            id: opportunityResumes.id,
            label: opportunityResumes.label,
            isDefault: opportunityResumes.isDefault,
          })
          .from(opportunityResumes)
          .where(eq(opportunityResumes.profileId, draft.profileId))
          .orderBy(desc(opportunityResumes.createdAt))
      : []
  const [profile] = isOwner
    ? await db.select().from(profiles).where(eq(profiles.id, draft.profileId)).limit(1)
    : []
  // Visitante só vê o que ele mesmo enviou neste rascunho: o e-mail não foi verificado.
  const selected =
    resumeRows.find((row) => row.id === draft.resumeId) ??
    (isOwner ? (resumeRows.find((row) => row.isDefault) ?? resumeRows[0]) : undefined)

  return {
    holdUntil: draft.holdUntil?.toISOString() ?? null,
    materials: {
      resumeId: selected?.id ?? null,
      resumeName: selected?.label ?? "",
      linkedin: draft.linkedinUrl ?? profile?.linkedinUrl ?? "",
      github: draft.githubUrl ?? profile?.githubUrl ?? "",
      portfolio: draft.portfolioUrl ?? profile?.portfolioUrl ?? "",
    },
    topicContext: draft.topicContext ?? {},
    savedResumes: isOwner ? resumeRows.map(({ id, label }) => ({ id, label })) : [],
  }
}

export type BookingDraftDetails = Awaited<ReturnType<typeof describeBookingDraft>>
