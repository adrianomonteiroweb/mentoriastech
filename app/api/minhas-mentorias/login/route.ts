import { NextResponse } from "next/server"
import { z } from "zod"
import {
  isLoginBlocked,
  recordLoginFailure,
  verifyMenteePassword,
} from "@/lib/auth/mentee-password"
import { createMenteeAccessSession, normalizeEmail } from "@/lib/utils/mentee-access"

const schema = z.object({
  email: z.string().trim().email("E-mail inválido"),
  password: z.string().min(1, "Informe a senha").max(200),
})

export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Dados inválidos" },
        { status: 400 },
      )
    }

    const email = normalizeEmail(parsed.data.email)

    if (await isLoginBlocked(request, email)) {
      return NextResponse.json(
        { error: "Muitas tentativas. Aguarde 15 minutos ou redefina sua senha." },
        { status: 429 },
      )
    }

    if (!(await verifyMenteePassword(email, parsed.data.password))) {
      await recordLoginFailure(request, email)
      return NextResponse.json({ error: "E-mail ou senha incorretos." }, { status: 401 })
    }

    await createMenteeAccessSession(email)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("[minhas-mentorias/login] Error:", error)
    return NextResponse.json({ error: "Erro ao entrar" }, { status: 500 })
  }
}
