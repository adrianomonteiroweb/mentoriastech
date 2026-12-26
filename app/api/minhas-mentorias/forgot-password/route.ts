import { NextResponse, after } from "next/server"
import { z } from "zod"
import { sendPasswordLink } from "@/lib/auth/mentee-password"
import { normalizeEmail } from "@/lib/utils/mentee-access"
import { safeNextPath } from "@/lib/utils/safe-next"

const schema = z.object({
  email: z.string().trim().email("E-mail inválido"),
  next: z.string().max(200).optional(),
})

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message || "Dados inválidos" },
      { status: 400 },
    )
  }

  const email = normalizeEmail(parsed.data.email)
  const requestUrl = request.url
  const next = safeNextPath(parsed.data.next)

  // Depois da resposta: nem o conteúdo nem o tempo revelam se o e-mail existe.
  after(async () => {
    try {
      await sendPasswordLink(email, requestUrl, next)
    } catch (error) {
      console.error("[minhas-mentorias/forgot-password] Error:", error)
    }
  })

  return NextResponse.json({ success: true })
}
