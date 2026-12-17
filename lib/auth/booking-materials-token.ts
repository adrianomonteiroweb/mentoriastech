import { SignJWT, jwtVerify } from "jose"

const ALG = "HS256"
const PURPOSE = "booking-materials"
const TOKEN_LIFETIME = "2h"

function getSecret() {
  const secret = process.env.AUTH_SECRET
  if (!secret) throw new Error("AUTH_SECRET is not set")
  return new TextEncoder().encode(secret)
}

export interface BookingMaterialsClaims {
  profileId: string
  /** Ausente em tokens emitidos antes de os materiais serem ligados à mentoria. */
  bookingId: string | null
}

/**
 * Token entregue na tela de sucesso para o visitante (sem login) enviar os
 * materiais à mentoria recém-solicitada e ao perfil do e-mail usado nela.
 *
 * Não definir `sub`: o middleware trata como sessão qualquer JWT com `sub`
 * assinado com AUTH_SECRET.
 */
export async function signBookingMaterialsToken(
  profileId: string,
  bookingId?: string,
): Promise<string> {
  return new SignJWT({ profileId, bookingId })
    .setAudience(PURPOSE)
    .setIssuedAt()
    .setExpirationTime(TOKEN_LIFETIME)
    .setProtectedHeader({ alg: ALG })
    .sign(getSecret())
}

/** Retorna perfil e mentoria autorizados, ou null quando o token é inválido ou expirou. */
export async function verifyBookingMaterialsToken(
  token: string,
): Promise<BookingMaterialsClaims | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret(), {
      algorithms: [ALG],
      audience: PURPOSE,
    })
    if (typeof payload.profileId !== "string") return null
    return {
      profileId: payload.profileId,
      bookingId: typeof payload.bookingId === "string" ? payload.bookingId : null,
    }
  } catch {
    return null
  }
}
