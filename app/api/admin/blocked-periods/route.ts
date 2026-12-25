import { NextResponse } from "next/server"
import { z } from "zod"
import {
  dateSchema,
  listBookedSessions,
  resolveAgendaMentorId,
  todayInBrazil,
} from "@/lib/booking/agenda-admin"
import { db, mentorBlockedPeriods } from "@/lib/db"
import { listBlockedPeriods, type BlockedPeriod } from "@/lib/db/blocked-periods"
import { AuthError, requireMentorAccess } from "@/lib/utils/auth"

const MAX_PERIODS = 60
const MAX_PERIOD_DAYS = 366
const DAY_MS = 24 * 60 * 60 * 1000

const periodSchema = z
  .object({ start_date: dateSchema, end_date: dateSchema })
  .refine((period) => period.end_date >= period.start_date, {
    message: "A data final precisa ser igual ou posterior à data inicial",
  })
  .refine(
    (period) =>
      (Date.parse(period.end_date) - Date.parse(period.start_date)) / DAY_MS < MAX_PERIOD_DAYS,
    { message: "O período pode ter no máximo 1 ano" },
  )

const createSchema = z.object({
  periods: z
    .array(periodSchema)
    .min(1, "Escolha pelo menos um dia")
    .max(MAX_PERIODS, `Escolha no máximo ${MAX_PERIODS} dias por vez`),
  reason: z.string().trim().max(200, "O motivo pode ter até 200 caracteres").optional(),
  confirm: z.boolean().optional(),
})

function toResponse(period: BlockedPeriod) {
  return {
    id: period.id,
    start_date: period.startDate,
    end_date: period.endDate,
    reason: period.reason,
  }
}

function errorResponse(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  console.error("[blocked-periods] Error:", error)
  return NextResponse.json({ error: "Erro interno" }, { status: 500 })
}

export async function GET(request: Request) {
  try {
    const profile = await requireMentorAccess()
    const periods = await listBlockedPeriods({
      mentorId: resolveAgendaMentorId(request, profile),
      from: todayInBrazil(),
    })
    return NextResponse.json({ data: periods.map(toResponse) })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function POST(request: Request) {
  try {
    const profile = await requireMentorAccess()
    const mentorId = resolveAgendaMentorId(request, profile)

    const parsed = createSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos" },
        { status: 400 },
      )
    }

    const { periods, reason, confirm } = parsed.data
    const today = todayInBrazil()
    if (periods.some((period) => period.start_date < today)) {
      return NextResponse.json({ error: "Escolha datas a partir de hoje" }, { status: 400 })
    }

    // Repetir um dia já bloqueado só criaria itens duplicados na lista.
    const existing = await listBlockedPeriods({ mentorId, from: today })
    const newPeriods = periods.filter(
      (period) =>
        !existing.some(
          (item) => item.startDate <= period.start_date && item.endDate >= period.end_date,
        ),
    )
    if (newPeriods.length === 0) {
      return NextResponse.json({ error: "Essas datas já estão bloqueadas" }, { status: 400 })
    }

    if (!confirm) {
      const booked = await listBookedSessions({
        mentorId,
        from: newPeriods.map((period) => period.start_date).sort()[0],
        to: newPeriods.map((period) => period.end_date).sort().at(-1),
        matches: (date) =>
          newPeriods.some((period) => period.start_date <= date && date <= period.end_date),
      })

      if (booked.length > 0) {
        return NextResponse.json(
          {
            error: "Há mentorias marcadas nessas datas",
            code: "has_bookings",
            bookings: booked,
          },
          { status: 409 },
        )
      }
    }

    const created = await db
      .insert(mentorBlockedPeriods)
      .values(
        newPeriods.map((period) => ({
          mentorId,
          startDate: period.start_date,
          endDate: period.end_date,
          reason: reason || null,
        })),
      )
      .returning()

    return NextResponse.json({ data: created.map(toResponse) }, { status: 201 })
  } catch (error) {
    return errorResponse(error)
  }
}
