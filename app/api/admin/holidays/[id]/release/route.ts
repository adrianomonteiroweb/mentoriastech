import { NextResponse } from "next/server"
import { and, eq } from "drizzle-orm"
import { z } from "zod"
import { resolveAgendaMentorId, todayInBrazil } from "@/lib/booking/agenda-admin"
import { db, holidays, mentorHolidayReleases } from "@/lib/db"
import { nextOccurrence } from "@/lib/db/holidays"
import { AuthError, requireMentorAccess } from "@/lib/utils/auth"

const releaseSchema = z.object({ released: z.boolean() })

/** O mentor escolhe atender, ou não, na próxima data do feriado. */
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const profile = await requireMentorAccess()
    const mentorId = resolveAgendaMentorId(request, profile)
    const { id } = await params

    const parsed = releaseSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json({ error: "Dados inválidos" }, { status: 400 })
    }

    const [holiday] = z.string().uuid().safeParse(id).success
      ? await db.select().from(holidays).where(eq(holidays.id, id)).limit(1)
      : []
    const date = holiday ? nextOccurrence(holiday, todayInBrazil()) : null
    if (!date) {
      return NextResponse.json({ error: "Feriado não encontrado" }, { status: 404 })
    }

    if (parsed.data.released) {
      await db
        .insert(mentorHolidayReleases)
        .values({ holidayId: id, mentorId, date })
        .onConflictDoNothing()
    } else {
      await db
        .delete(mentorHolidayReleases)
        .where(
          and(
            eq(mentorHolidayReleases.holidayId, id),
            eq(mentorHolidayReleases.mentorId, mentorId),
            eq(mentorHolidayReleases.date, date),
          ),
        )
    }

    return NextResponse.json({ data: { released: parsed.data.released, date } })
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error("[holidays] Error:", error)
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }
}
