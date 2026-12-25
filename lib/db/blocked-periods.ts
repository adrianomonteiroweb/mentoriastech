import { and, asc, eq, gte, lte } from "drizzle-orm"
import { db, mentorBlockedPeriods } from "@/lib/db"
import { holidayFallsOn, listHolidayReleases, listHolidays } from "@/lib/db/holidays"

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

function isDateBlocked(
  periods: Pick<BlockedPeriod, "mentorId" | "startDate" | "endDate">[],
  mentorId: string,
  date: string,
) {
  return periods.some(
    (period) =>
      period.mentorId === mentorId && period.startDate <= date && date <= period.endDate,
  )
}

export type IsUnavailable = (mentorId: string, date: string) => boolean

/**
 * Dias em que o mentor não atende: os que ele bloqueou e os feriados do admin que
 * ele não liberou. Só responde por datas entre `from` e `to`.
 */
export async function loadUnavailability(params: {
  mentorId?: string | null
  from: string
  to?: string
}): Promise<IsUnavailable> {
  const [periods, holidayRows, releases] = await Promise.all([
    listBlockedPeriods(params),
    listHolidays(),
    listHolidayReleases(params),
  ])
  const released = new Set(
    releases.map((release) => `${release.holidayId}::${release.mentorId}::${release.date}`),
  )

  return (mentorId, date) =>
    isDateBlocked(periods, mentorId, date) ||
    holidayRows.some(
      (holiday) =>
        holidayFallsOn(holiday, date) && !released.has(`${holiday.id}::${mentorId}::${date}`),
    )
}
