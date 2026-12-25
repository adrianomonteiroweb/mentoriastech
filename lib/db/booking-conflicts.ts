import { and, eq, gt, gte, inArray, ne } from "drizzle-orm"
import { bookingDrafts, bookings, db } from "@/lib/db"
import { loadUnavailability } from "@/lib/db/blocked-periods"

export const BLOCKING_STATUSES = ["pending", "confirmed", "payment_pending", "paid", "scheduled"] as const

export function normalizeBookingTime(time: string) {
  return time.length === 5 ? `${time}:00` : time
}

export async function hasBookingConflict(params: {
  sessionDate?: string | null
  startTime?: string | null
  mentorId?: string | null
  excludeBookingId?: string
  /**
   * Considera também horários reservados por rascunhos, dias bloqueados pelo
   * mentor e feriados. Só nos pedidos de mentorados: o mentor pode usar um horário que ainda
   * é só um rascunho e marcar em um dia bloqueado.
   */
  respectHolds?: boolean
  /** Reservas deste perfil não bloqueiam (é quem está solicitando). */
  holderProfileId?: string
}) {
  if (!params.sessionDate || !params.startTime) return false

  const filters = [
    eq(bookings.sessionDate, params.sessionDate),
    eq(bookings.startTime, normalizeBookingTime(params.startTime)),
    inArray(bookings.status, BLOCKING_STATUSES),
  ]

  if (params.mentorId) {
    filters.push(eq(bookings.mentorId, params.mentorId))
  }

  if (params.excludeBookingId) {
    filters.push(ne(bookings.id, params.excludeBookingId))
  }

  const [existing] = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(and(...filters))
    .limit(1)

  if (existing || !params.respectHolds) return Boolean(existing)

  if (params.mentorId) {
    const isUnavailable = await loadUnavailability({
      mentorId: params.mentorId,
      from: params.sessionDate,
      to: params.sessionDate,
    })
    if (isUnavailable(params.mentorId, params.sessionDate)) return true
  }

  const holdFilters = [
    eq(bookingDrafts.sessionDate, params.sessionDate),
    eq(bookingDrafts.startTime, normalizeBookingTime(params.startTime)),
    gt(bookingDrafts.holdUntil, new Date()),
  ]
  if (params.mentorId) holdFilters.push(eq(bookingDrafts.mentorId, params.mentorId))

  const holds = await db
    .select({ profileId: bookingDrafts.profileId })
    .from(bookingDrafts)
    .where(and(...holdFilters))

  return holds.some((hold) => hold.profileId !== params.holderProfileId)
}

/** Horários reservados por rascunhos a partir de `fromDate`, para tirar da agenda. */
export async function listDraftHolds(fromDate: string, excludeDraftId?: string | null) {
  const holds = await db
    .select({
      id: bookingDrafts.id,
      mentorId: bookingDrafts.mentorId,
      sessionDate: bookingDrafts.sessionDate,
      startTime: bookingDrafts.startTime,
    })
    .from(bookingDrafts)
    .where(and(gte(bookingDrafts.sessionDate, fromDate), gt(bookingDrafts.holdUntil, new Date())))

  return holds.filter((hold) => hold.id !== excludeDraftId)
}
