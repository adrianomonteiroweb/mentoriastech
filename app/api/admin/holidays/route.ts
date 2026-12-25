import { NextResponse } from "next/server"
import { z } from "zod"
import {
  dateSchema,
  listBookedSessions,
  resolveAgendaMentorId,
  todayInBrazil,
} from "@/lib/booking/agenda-admin"
import { db, holidays } from "@/lib/db"
import {
  holidayFallsOn,
  listHolidayReleases,
  listHolidays,
  nextOccurrence,
} from "@/lib/db/holidays"
import { AuthError, requireMentorAccess, requireRole } from "@/lib/utils/auth"

const createSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Informe o nome do feriado")
    .max(100, "O nome pode ter até 100 caracteres"),
  date: dateSchema,
  repeats_yearly: z.boolean().default(true),
  confirm: z.boolean().optional(),
})

function errorResponse(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  console.error("[holidays] Error:", error)
  return NextResponse.json({ error: "Erro interno" }, { status: 500 })
}

/** Próximos feriados e se o mentor da agenda escolheu atender em cada um. */
export async function GET(request: Request) {
  try {
    const profile = await requireMentorAccess()
    const mentorId = resolveAgendaMentorId(request, profile)
    const today = todayInBrazil()

    const [rows, releases] = await Promise.all([
      listHolidays(),
      listHolidayReleases({ mentorId, from: today }),
    ])

    const data = rows
      .flatMap((holiday) => {
        const nextDate = nextOccurrence(holiday, today)
        if (!nextDate) return []
        return {
          id: holiday.id,
          name: holiday.name,
          next_date: nextDate,
          repeats_yearly: holiday.repeatsYearly,
          released: releases.some(
            (release) => release.holidayId === holiday.id && release.date === nextDate,
          ),
        }
      })
      .sort((a, b) => a.next_date.localeCompare(b.next_date))

    return NextResponse.json({ can_manage: profile.role === "admin", data })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function POST(request: Request) {
  try {
    await requireRole("admin")

    const parsed = createSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos" },
        { status: 400 },
      )
    }

    const { name, date, repeats_yearly: repeatsYearly, confirm } = parsed.data
    if (date < todayInBrazil()) {
      return NextResponse.json({ error: "Escolha uma data a partir de hoje" }, { status: 400 })
    }

    const sameDate = (await listHolidays()).find((holiday) => holidayFallsOn(holiday, date))
    if (sameDate) {
      return NextResponse.json(
        { error: `Já existe um feriado nesta data: ${sameDate.name}` },
        { status: 409 },
      )
    }

    if (!confirm) {
      const booked = await listBookedSessions({
        from: date,
        to: repeatsYearly ? undefined : date,
        matches: (sessionDate) => holidayFallsOn({ date, repeatsYearly }, sessionDate),
      })
      if (booked.length > 0) {
        return NextResponse.json(
          { error: "Há mentorias marcadas nesta data", code: "has_bookings", bookings: booked },
          { status: 409 },
        )
      }
    }

    const [created] = await db
      .insert(holidays)
      .values({ name, date, repeatsYearly })
      .onConflictDoNothing()
      .returning({ id: holidays.id })
    if (!created) {
      return NextResponse.json({ error: "Já existe um feriado nesta data" }, { status: 409 })
    }

    return NextResponse.json({ data: created }, { status: 201 })
  } catch (error) {
    return errorResponse(error)
  }
}
