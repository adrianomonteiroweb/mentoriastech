import { NextResponse } from "next/server"
import { and, asc, eq, gte, inArray, lte, or } from "drizzle-orm"
import { z } from "zod"
import { bookings, db, mentorBlockedPeriods, profiles } from "@/lib/db"
import { listBlockedPeriods, type BlockedPeriod } from "@/lib/db/blocked-periods"
import { BLOCKING_STATUSES } from "@/lib/db/booking-conflicts"
import { BRAZIL_TIMEZONE } from "@/lib/timezone"
import { AuthError, getMentorId, requireMentorAccess } from "@/lib/utils/auth"
import type { Profile } from "@/lib/types/database"

const MAX_PERIODS = 60
const MAX_PERIOD_DAYS = 366
const DAY_MS = 24 * 60 * 60 * 1000

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida")
  .refine((value) => {
    // Recusa datas que não existem, como 31/02.
    const date = new Date(`${value}T00:00:00Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
  }, "Data inválida")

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

function todayInBrazil() {
  return new Date().toLocaleDateString("en-CA", { timeZone: BRAZIL_TIMEZONE })
}

/** O admin pode agir na agenda do mentor filtrado; o mentor, só na própria. */
function resolveMentorId(request: Request, profile: Profile) {
  const requested = new URL(request.url).searchParams.get("mentorId")
  if (profile.role !== "admin" || !requested) return getMentorId(profile)
  if (!z.string().uuid().safeParse(requested).success) {
    throw new AuthError("Mentor inválido", 400)
  }
  return requested
}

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
      mentorId: resolveMentorId(request, profile),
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
    const mentorId = resolveMentorId(request, profile)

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
      const booked = await db
        .select({
          id: bookings.id,
          sessionDate: bookings.sessionDate,
          startTime: bookings.startTime,
          guestName: bookings.guestName,
          fullName: profiles.fullName,
        })
        .from(bookings)
        .leftJoin(profiles, eq(bookings.menteeId, profiles.id))
        .where(
          and(
            eq(bookings.mentorId, mentorId),
            inArray(bookings.status, BLOCKING_STATUSES),
            or(
              ...newPeriods.map((period) =>
                and(
                  gte(bookings.sessionDate, period.start_date),
                  lte(bookings.sessionDate, period.end_date),
                ),
              ),
            ),
          ),
        )
        .orderBy(asc(bookings.sessionDate), asc(bookings.startTime))

      if (booked.length > 0) {
        return NextResponse.json(
          {
            error: "Há mentorias marcadas nessas datas",
            code: "has_bookings",
            bookings: booked.map((booking) => ({
              id: booking.id,
              name: booking.fullName || booking.guestName || "Mentorado",
              session_date: booking.sessionDate,
              start_time: booking.startTime?.substring(0, 5) ?? null,
            })),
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
