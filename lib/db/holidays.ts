import { and, asc, eq, gte, lte } from "drizzle-orm"
import { db, holidays, mentorHolidayReleases, type Holiday } from "@/lib/db"

type HolidayRule = Pick<Holiday, "date" | "repeatsYearly">

/** `date` em "YYYY-MM-DD". Com repetição, vale do ano cadastrado em diante. */
export function holidayFallsOn(holiday: HolidayRule, date: string) {
  if (!holiday.repeatsYearly) return holiday.date === date
  return date >= holiday.date && date.slice(5) === holiday.date.slice(5)
}

/** Próxima data do feriado, contando hoje, ou null se já passou e não repete. */
export function nextOccurrence(holiday: HolidayRule, today: string): string | null {
  if (holiday.date >= today) return holiday.date
  if (!holiday.repeatsYearly) return null

  const monthDay = holiday.date.slice(5)
  const year = Number(today.slice(0, 4))
  // 29/02 só existe em ano bissexto, e o intervalo entre eles chega a 8 anos.
  for (let offset = 0; offset <= 8; offset++) {
    const candidate = `${year + offset}-${monthDay}`
    const exists = new Date(`${candidate}T00:00:00Z`).toISOString().startsWith(candidate)
    if (exists && candidate >= today) return candidate
  }
  return null
}

export async function listHolidays(): Promise<Holiday[]> {
  return db.select().from(holidays).orderBy(asc(holidays.date))
}

/** Datas de feriado em que o mentor escolheu atender. */
export async function listHolidayReleases(params: {
  mentorId?: string | null
  from: string
  to?: string
}) {
  const filters = [gte(mentorHolidayReleases.date, params.from)]
  if (params.to) filters.push(lte(mentorHolidayReleases.date, params.to))
  if (params.mentorId) filters.push(eq(mentorHolidayReleases.mentorId, params.mentorId))

  return db
    .select({
      holidayId: mentorHolidayReleases.holidayId,
      mentorId: mentorHolidayReleases.mentorId,
      date: mentorHolidayReleases.date,
    })
    .from(mentorHolidayReleases)
    .where(and(...filters))
}
