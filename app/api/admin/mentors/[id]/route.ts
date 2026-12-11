import { NextResponse } from "next/server"
import { requireRole } from "@/lib/utils/auth"
import { updateMentorAccount, updateMentorSchema } from "@/lib/db/mentor-accounts"

// PATCH: dados, senha e ativação/desativação de um mentor (somente admin).
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const admin = await requireRole("admin")
    const { id } = await params

    const parsed = updateMentorSchema.safeParse(await request.json())
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Dados invalidos" },
        { status: 400 },
      )
    }

    await updateMentorAccount(id, parsed.data, admin.id)
    return NextResponse.json({ success: true })
  } catch (error) {
    const status = (error as { status?: number }).status || 500
    if (status === 500) console.error("[admin/mentors/:id] Error:", error)
    const message = status === 500 ? "Erro interno" : (error as Error).message
    return NextResponse.json({ error: message }, { status })
  }
}
