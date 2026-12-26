/** Fortaleza não tem horário de verão: o deslocamento é sempre -03:00. */
const OFFSET = "-03:00"
const TIME_ZONE = "America/Fortaleza"

export const MINUTE_MS = 60_000
export const HOUR_MS = 60 * MINUTE_MS

export const CHECKIN_OPENS_HOURS = 24
export const CHECKIN_CLOSES_HOURS = 1

/** `date` em "YYYY-MM-DD" e `time` em "HH:MM", no horário de Fortaleza. */
export function toEventInstant(date: string, time: string): Date {
  return new Date(`${date}T${time}:00${OFFSET}`)
}

export function toEventDateAndTime(instant: Date): { date: string; time: string } {
  const local = new Date(instant.getTime() - 3 * HOUR_MS).toISOString()
  return { date: local.slice(0, 10), time: local.slice(11, 16) }
}

/** Janela padrão do check-in. Com menos de 24 horas até o evento, abre na hora. */
export function getCheckinWindow(startsAt: Date, now: Date) {
  const opensAt = new Date(startsAt.getTime() - CHECKIN_OPENS_HOURS * HOUR_MS)
  return {
    checkinOpensAt: opensAt < now ? now : opensAt,
    checkinClosesAt: new Date(startsAt.getTime() - CHECKIN_CLOSES_HOURS * HOUR_MS),
  }
}

/**
 * Datas semanais a partir da primeira. As repetições que caem em feriado são
 * puladas; a primeira data foi escolhida pela pessoa e sempre vale.
 */
export function weeklyDates(first: string, weeks: number, isHoliday: (date: string) => boolean) {
  const dates = [first]
  const skipped: string[] = []
  for (let week = 1; week < weeks; week++) {
    const day = new Date(`${first}T00:00:00Z`)
    day.setUTCDate(day.getUTCDate() + week * 7)
    const date = day.toISOString().slice(0, 10)
    if (isHoliday(date)) skipped.push(date)
    else dates.push(date)
  }
  return { dates, skipped }
}

const LONG = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "2-digit",
  minute: "2-digit",
})
const SHORT = new Intl.DateTimeFormat("pt-BR", {
  timeZone: TIME_ZONE,
  weekday: "short",
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
})

/** Ex.: "quarta-feira, 7 de janeiro às 19:00". */
export function formatEventDate(value: Date | string): string {
  return LONG.format(new Date(value))
}

/** Ex.: "qua., 07/01, 19:00". */
export function formatEventDateShort(value: Date | string): string {
  return SHORT.format(new Date(value))
}
