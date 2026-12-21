import { SignJWT, jwtVerify } from "jose"

const ALG = "HS256"
const PURPOSE = "booking-draft"
/** Mesmo prazo do rascunho salvo no navegador (lib/offline/booking-draft-store.ts). */
const TOKEN_LIFETIME = "7d"

function getSecret() {
  const secret = process.env.AUTH_SECRET
  if (!secret) throw new Error("AUTH_SECRET is not set")
  return new TextEncoder().encode(secret)
}

/**
 * Autoriza o visitante (sem login) a continuar o próprio rascunho de solicitação.
 *
 * Não definir `sub`: o middleware trata como sessão qualquer JWT com `sub`
 * assinado com AUTH_SECRET.
 */
export async function signBookingDraftToken(draftId: string): Promise<string> {
  return new SignJWT({ draftId })
    .setAudience(PURPOSE)
    .setIssuedAt()
    .setExpirationTime(TOKEN_LIFETIME)
    .setProtectedHeader({ alg: ALG })
    .sign(getSecret())
}

/** Id do rascunho autorizado pelo header Authorization, ou null se inválido ou expirado. */
export async function readBookingDraftToken(request: Request): Promise<string | null> {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "")
  if (!token) return null
  try {
    const { payload } = await jwtVerify(token, getSecret(), {
      algorithms: [ALG],
      audience: PURPOSE,
    })
    return typeof payload.draftId === "string" ? payload.draftId : null
  } catch {
    return null
  }
}
