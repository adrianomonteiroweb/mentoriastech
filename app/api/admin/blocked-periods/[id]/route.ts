import { NextResponse } from "next/server"
import { and, eq } from "drizzle-orm"
import { z } from "zod"
import { db, mentorBlockedPeriods } from "@/lib/db"
import { AuthError, getMentorId, requireMentorAccess } from "@/lib/utils/auth"

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const profile = await requireMentorAccess()
    const { id } = await params
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Bloqueio não encontrado" }, { status: 404 })
    }

    const deleted = await db
      .delete(mentorBlockedPeriods)
      .where(
        profile.role === "admin"
          ? eq(mentorBlockedPeriods.id, id)
          : and(
              eq(mentorBlockedPeriods.id, id),
              eq(mentorBlockedPeriods.mentorId, getMentorId(profile)),
            ),
      )
      .returning({ id: mentorBlockedPeriods.id })

    if (deleted.length === 0) {
      return NextResponse.json({ error: "Bloqueio não encontrado" }, { status: 404 })
    }
    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error("[blocked-periods] Error:", error)
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }
}
