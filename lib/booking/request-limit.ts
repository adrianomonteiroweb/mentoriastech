import { and, eq } from "drizzle-orm"
import { bookings, db } from "@/lib/db"
import { BRAZIL_TIMEZONE } from "@/lib/timezone"

export const MAX_MONTHLY_REQUESTS = 3

export interface RequestLimit {
  allowed: boolean
  reason: "cooldown" | "monthly_limit" | null
  /** "YYYY-MM-DD" a partir de quando pode solicitar de novo (null quando já pode). */
  availableAt: string | null
  /** Solicitações que ainda cabem no mês. */
  remaining: number
}

/** Dia do calendário de Brasília ("YYYY-MM-DD"). */
export function toBrazilDate(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: BRAZIL_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date)
}

/** Mesmo dia do mês seguinte; se não existir, o último dia dele (31/01 → 28/02). */
export function addOneMonth(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number)
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  return new Date(Date.UTC(year, month, Math.min(day, lastDay))).toISOString().slice(0, 10)
}

/**
 * Regra do limite: após uma mentoria concluída, espera 1 mês contado da data da
 * sessão; sem conclusão, até 3 solicitações por mês do calendário.
 */
export function evaluateRequestLimit({
  today,
  requestDates,
  completedSessionDates,
}: {
  today: string
  requestDates: string[]
  completedSessionDates: string[]
}): RequestLimit {
  const month = today.slice(0, 7)
  const used = requestDates.filter((date) => date.startsWith(month)).length
  const remaining = Math.max(0, MAX_MONTHLY_REQUESTS - used)

  const lastSession = completedSessionDates
    // Sessão concluída antes da data marcada: a espera conta de hoje, não do futuro.
    .map((date) => (date > today ? today : date))
    .sort()
    .at(-1)
  const cooldownEnd = lastSession ? addOneMonth(lastSession) : null
  if (cooldownEnd && today < cooldownEnd) {
    return { allowed: false, reason: "cooldown", availableAt: cooldownEnd, remaining: 0 }
  }

  if (remaining === 0) {
    return {
      allowed: false,
      reason: "monthly_limit",
      availableAt: addOneMonth(`${month}-01`),
      remaining: 0,
    }
  }

  return { allowed: true, reason: null, availableAt: null, remaining }
}

/** Limite atual do mentorado, somando todos os mentores (só mentorias gratuitas). */
export async function getRequestLimit(profileId: string, now = new Date()): Promise<RequestLimit> {
  const rows = await db
    .select({
      requestedAt: bookings.requestedAt,
      sessionDate: bookings.sessionDate,
      status: bookings.status,
    })
    .from(bookings)
    .where(and(eq(bookings.menteeId, profileId), eq(bookings.bookingType, "free")))

  // Sem `requestedAt`: criada pelo mentor no painel ou por trilha, não conta.
  const requested = rows.flatMap((row) =>
    row.requestedAt ? [{ ...row, day: toBrazilDate(new Date(row.requestedAt)) }] : [],
  )

  return evaluateRequestLimit({
    today: toBrazilDate(now),
    requestDates: requested.map((row) => row.day),
    completedSessionDates: requested
      .filter((row) => row.status === "completed")
      .map((row) => row.sessionDate ?? row.day),
  })
}

export function requestLimitMessage(limit: RequestLimit): string {
  if (limit.allowed || !limit.availableAt) return ""
  const [year, month, day] = limit.availableAt.split("-")
  const reason =
    limit.reason === "cooldown"
      ? "Você concluiu uma mentoria há menos de 1 mês."
      : `Você já fez ${MAX_MONTHLY_REQUESTS} solicitações neste mês.`
  return `${reason} Você poderá solicitar novamente a partir de ${day}/${month}/${year}.`
}
