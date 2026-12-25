import { and, asc, eq, gte, inArray, lte } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import { z } from "zod"
import { bookings, db, profiles } from "@/lib/db"
import { BLOCKING_STATUSES } from "@/lib/db/booking-conflicts"
import { BRAZIL_TIMEZONE } from "@/lib/timezone"
import type { Profile } from "@/lib/types/database"
import { AuthError, getMentorId } from "@/lib/utils/auth"

// Apoio das rotas de dias bloqueados e feriados.

const mentorProfiles = alias(profiles, "mentor_profiles")

export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida")
  .refine((value) => {
    // Recusa datas que não existem, como 31/02.
    const date = new Date(`${value}T00:00:00Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
  }, "Data inválida")

export function todayInBrazil() {
  return new Date().toLocaleDateString("en-CA", { timeZone: BRAZIL_TIMEZONE })
}

/** O admin pode agir na agenda do mentor filtrado; o mentor, só na própria. */
export function resolveAgendaMentorId(request: Request, profile: Profile) {
  const requested = new URL(request.url).searchParams.get("mentorId")
  if (profile.role !== "admin" || !requested) return getMentorId(profile)
  if (!z.string().uuid().safeParse(requested).success) {
    throw new AuthError("Mentor inválido", 400)
  }
  return requested
}

/** Mentorias ativas nas datas aceitas por `matches`, para avisar antes de bloquear. */
export async function listBookedSessions(params: {
  /** Sem mentor, procura na agenda de todos. */
  mentorId?: string
  from: string
  to?: string
  matches: (date: string) => boolean
}) {
  const filters = [
    gte(bookings.sessionDate, params.from),
    inArray(bookings.status, BLOCKING_STATUSES),
  ]
  if (params.to) filters.push(lte(bookings.sessionDate, params.to))
  if (params.mentorId) filters.push(eq(bookings.mentorId, params.mentorId))

  const rows = await db
    .select({
      id: bookings.id,
      sessionDate: bookings.sessionDate,
      startTime: bookings.startTime,
      guestName: bookings.guestName,
      menteeName: profiles.fullName,
      mentorName: mentorProfiles.fullName,
    })
    .from(bookings)
    .leftJoin(profiles, eq(bookings.menteeId, profiles.id))
    .leftJoin(mentorProfiles, eq(bookings.mentorId, mentorProfiles.id))
    .where(and(...filters))
    .orderBy(asc(bookings.sessionDate), asc(bookings.startTime))

  return rows
    .filter((row) => row.sessionDate !== null && params.matches(row.sessionDate))
    .map((row) => ({
      id: row.id,
      name: row.menteeName || row.guestName || "Mentorado",
      mentor_name: row.mentorName || "Mentor",
      session_date: row.sessionDate,
      start_time: row.startTime?.substring(0, 5) ?? null,
    }))
}
