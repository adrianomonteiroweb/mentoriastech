import { NextResponse } from "next/server"
import { z } from "zod"
import { resetMenteePassword } from "@/lib/auth/mentee-password"
import { createMenteeAccessSession } from "@/lib/utils/mentee-access"

const schema = z.object({
  token: z.string().min(1, "Link inválido").max(200, "Link inválido"),
  password: z
    .string()
    .min(8, "A senha deve ter pelo menos 8 caracteres")
    // O bcrypt ignora o que passa de 72 bytes.
    .refine((value) => Buffer.byteLength(value) <= 72, "A senha é longa demais"),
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

    const email = await resetMenteePassword(parsed.data.token, parsed.data.password)
    if (!email) {
      return NextResponse.json(
        { error: "Este link é inválido ou expirou. Solicite um novo." },
        { status: 401 },
      )
    }

    await createMenteeAccessSession(email)
    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("[minhas-mentorias/reset-password] Error:", error)
    return NextResponse.json({ error: "Erro ao salvar a senha" }, { status: 500 })
  }
}
