import { SignJWT, jwtVerify } from "jose"

const ALG = "HS256"
const PURPOSE = "booking-materials"
const TOKEN_LIFETIME = "2h"

function getSecret() {
  const secret = process.env.AUTH_SECRET
  if (!secret) throw new Error("AUTH_SECRET is not set")
  return new TextEncoder().encode(secret)
}

/**
 * Token entregue na tela de sucesso para o visitante (sem login) enviar os
 * materiais ao perfil do e-mail usado na solicitação.
 *
 * Não definir `sub`: o middleware trata como sessão qualquer JWT com `sub`
 * assinado com AUTH_SECRET.
 */
export async function signBookingMaterialsToken(profileId: string): Promise<string> {
  return new SignJWT({ profileId })
    .setAudience(PURPOSE)
    .setIssuedAt()
    .setExpirationTime(TOKEN_LIFETIME)
    .setProtectedHeader({ alg: ALG })
    .sign(getSecret())
}

/** Retorna o id do perfil ou null quando o token é inválido ou expirou. */
export async function verifyBookingMaterialsToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret(), {
      algorithms: [ALG],
      audience: PURPOSE,
    })
    return typeof payload.profileId === "string" ? payload.profileId : null
  } catch {
    return null
  }
}
