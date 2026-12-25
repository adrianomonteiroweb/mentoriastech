// Mapeamento: 0=Dom, 1=Seg, 2=Ter, 3=Qua, 4=Qui, 5=Sex, 6=Sáb
const SHORT_DAYS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"]
const LONG_DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"]

// RRULE BYDAY → day number (0=Dom … 6=Sáb)
const BYDAY_MAP: Record<string, number> = {
  SU: 0,
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6,
}

export type SlotRow = {
  dayOfWeek: number | null
  rrule: string | null
  startTime: string
  mentorId: string
}

/** Dias da semana únicos e ordenados a partir de slots ativos de um mentor. */
export function getDaysFromSlots(slots: SlotRow[]): number[] {
  const days = new Set<number>()

  for (const slot of slots) {
    if (slot.dayOfWeek !== null && !slot.rrule) {
      days.add(slot.dayOfWeek)
    } else if (slot.rrule) {
      const match = slot.rrule.match(/BYDAY=([A-Z,]+)/)
      if (match) {
        for (const code of match[1].split(",")) {
          const day = BYDAY_MAP[code.trim()]
          if (day !== undefined) days.add(day)
        }
      }
    }
  }

  return Array.from(days).sort((a, b) => a - b)
}

/**
 * ISO date string do próximo slot disponível a partir de hoje (exclusive).
 * Verifica apenas slots livres (dayOfWeek, sem rrule), pois os pagos precisam
 * do expandRRuleDates completo — retorna null quando não há slots livres.
 * bookedSet: set de strings "YYYY-MM-DD HH:MM" já ocupados.
 * isBlocked: dias inteiros sem atendimento (bloqueios e feriados).
 */
export function getNextAvailableDate(
  slots: SlotRow[],
  bookedSet: Set<string>,
  isBlocked: (date: string) => boolean = () => false,
): string | null {
  const freeSlots = slots.filter((s) => s.dayOfWeek !== null && !s.rrule)
  if (freeSlots.length === 0) return null

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  // Mesmo alcance da agenda (16 semanas), para passar de férias longas
  for (let d = 1; d <= 16 * 7; d++) {
    const candidate = new Date(today)
    candidate.setDate(today.getDate() + d)
    const dow = candidate.getDay()
    const dateStr = candidate.toISOString().split("T")[0]
    if (isBlocked(dateStr)) continue

    for (const slot of freeSlots) {
      if (slot.dayOfWeek !== dow) continue
      const time = slot.startTime.substring(0, 5)
      if (bookedSet.has(`${dateStr} ${time}`)) continue
      return dateStr
    }
  }

  return null
}

export function formatDayOfWeek(day: number, format: "short" | "long"): string {
  return format === "short" ? (SHORT_DAYS[day] ?? "") : (LONG_DAYS[day] ?? "")
}

/**
 * Descrição legível da próxima data disponível.
 * short — versão compacta para o card: "Amanhã", "Em 2 dias", "Qua, 18/12"
 * long  — versão completa para o sheet: "quarta-feira, 18/12"
 */
export function formatNextDate(isoDate: string, format: "short" | "long" = "short"): string {
  const date = new Date(isoDate + "T12:00:00")
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const diffDays = Math.round((date.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))

  const dayNum = String(date.getDate()).padStart(2, "0")
  const monthNum = String(date.getMonth() + 1).padStart(2, "0")
  const dateStr = `${dayNum}/${monthNum}`

  if (format === "long") {
    return `${formatDayOfWeek(date.getDay(), "long")}, ${dateStr}`
  }

  if (diffDays === 1) return `Amanhã · ${formatDayOfWeek(date.getDay(), "short")}, ${dateStr}`
  if (diffDays <= 4) return `Em ${diffDays} dias · ${formatDayOfWeek(date.getDay(), "short")}, ${dateStr}`
  return `${formatDayOfWeek(date.getDay(), "short")}, ${dateStr}`
}

/** Lista de dias formatados para exibição em texto corrido. */
export function formatDaysList(days: number[], format: "short" | "long"): string {
  if (days.length === 0) return ""
  const names = days.map((d) => formatDayOfWeek(d, format))
  if (names.length === 1) return names[0]
  return names.slice(0, -1).join(", ") + " e " + names[names.length - 1]
}
