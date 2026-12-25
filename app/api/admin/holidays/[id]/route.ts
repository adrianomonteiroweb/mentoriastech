import { NextResponse } from "next/server"
import { eq } from "drizzle-orm"
import { z } from "zod"
import { db, holidays } from "@/lib/db"
import { AuthError, requireRole } from "@/lib/utils/auth"

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    await requireRole("admin")
    const { id } = await params
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Feriado não encontrado" }, { status: 404 })
    }

    const deleted = await db
      .delete(holidays)
      .where(eq(holidays.id, id))
      .returning({ id: holidays.id })
    if (deleted.length === 0) {
      return NextResponse.json({ error: "Feriado não encontrado" }, { status: 404 })
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error("[holidays] Error:", error)
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }
}
