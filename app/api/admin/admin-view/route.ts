import { cookies } from "next/headers"
import { z } from "zod"
import { requireRole, AuthError } from "@/lib/utils/auth"
import { ADMIN_VIEW_COOKIE } from "@/lib/auth/cookies"

const bodySchema = z.object({
  enabled: z.boolean(),
})

export async function POST(request: Request) {
  try {
    await requireRole("admin")

    const body = await request.json()
    const { enabled } = bodySchema.parse(body)

    const cookieStore = await cookies()

    if (enabled) {
      cookieStore.set(ADMIN_VIEW_COOKIE, "1", {
        httpOnly: false,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
      })
    } else {
      cookieStore.delete(ADMIN_VIEW_COOKIE)
    }

    return Response.json({ enabled })
  } catch (error) {
    if (error instanceof AuthError) {
      return Response.json({ error: error.message }, { status: error.status })
    }
    return Response.json({ error: "Erro interno do servidor" }, { status: 500 })
  }
}
