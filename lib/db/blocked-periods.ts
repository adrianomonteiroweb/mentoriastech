import { and, asc, eq, gte, lte } from "drizzle-orm"
import { db, mentorBlockedPeriods } from "@/lib/db"

/** Dias inteiros sem mentoria. Datas em "YYYY-MM-DD", as duas inclusivas. */
export type BlockedPeriod = {
  id: string
  mentorId: string
  startDate: string
  endDate: string
  reason: string | null
}

/** Bloqueios que cruzam o intervalo; sem `to`, todos os que terminam a partir de `from`. */
export async function listBlockedPeriods(params: {
  mentorId?: string | null
  from: string
  to?: string
}): Promise<BlockedPeriod[]> {
  const filters = [gte(mentorBlockedPeriods.endDate, params.from)]
  if (params.to) filters.push(lte(mentorBlockedPeriods.startDate, params.to))
  if (params.mentorId) filters.push(eq(mentorBlockedPeriods.mentorId, params.mentorId))

  return db
    .select({
      id: mentorBlockedPeriods.id,
      mentorId: mentorBlockedPeriods.mentorId,
      startDate: mentorBlockedPeriods.startDate,
      endDate: mentorBlockedPeriods.endDate,
      reason: mentorBlockedPeriods.reason,
    })
    .from(mentorBlockedPeriods)
    .where(and(...filters))
    .orderBy(asc(mentorBlockedPeriods.startDate), asc(mentorBlockedPeriods.endDate))
}

export function isDateBlocked(
  periods: Pick<BlockedPeriod, "mentorId" | "startDate" | "endDate">[],
  mentorId: string,
  date: string,
) {
  return periods.some(
    (period) =>
      period.mentorId === mentorId && period.startDate <= date && date <= period.endDate,
  )
}
