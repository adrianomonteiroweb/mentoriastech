import { formatEventDateShort, MINUTE_MS } from "@/lib/groups/event-time"

export const NOT_ENOUGH_REASON = "não atingiu o mínimo de participantes"

export const NO_PLACE_REASON = "o local não foi definido"

export interface EventStatusInput {
  format: "online" | "in_person"
  placeId: string | null
  startsAt: Date
  durationMinutes: number
  minParticipants: number
  maxParticipants: number
  checkinOpensAt: Date
  checkinClosesAt: Date
  cancelledAt: Date | null
  cancelReason: string | null
  finalizedAt: Date | null
  checkinCount: number
}

export const EVENT_STATUS_LABELS = {
  pending: "À confirmar",
  confirmed: "Confirmado",
  cancelled: "Cancelado",
  done: "Realizado",
} as const

export type EventStatusKey = keyof typeof EVENT_STATUS_LABELS

export interface EventStatus {
  key: EventStatusKey
  label: string
  detail: string
  checkin: "not_open" | "open" | "closed"
  isFull: boolean
}

/** Situação do evento, calculada só com os dados e o relógio. Vale em todas as telas e na API. */
export function getEventStatus(event: EventStatusInput, now = new Date()): EventStatus {
  const { checkinCount: count, minParticipants: min, maxParticipants: max } = event
  const isFull = count >= max
  const build = (key: EventStatusKey, detail: string, checkin: EventStatus["checkin"]) => ({
    key,
    label: EVENT_STATUS_LABELS[key],
    detail,
    checkin,
    isFull,
  })

  if (event.cancelledAt) return build("cancelled", event.cancelReason ?? "", "closed")

  const isClosed = event.finalizedAt !== null || event.checkinClosesAt <= now
  // Depois de encerrado, o resultado gravado vale mesmo que alguém saia do grupo.
  const isPlaceMissing =
    event.format === "in_person" && event.placeId === null && event.finalizedAt === null
  if (isPlaceMissing) {
    return isClosed
      ? build("cancelled", NO_PLACE_REASON, "closed")
      : build("pending", "local a definir", "not_open")
  }
  const isConfirmed = event.finalizedAt !== null || count >= min
  if (isClosed && !isConfirmed) return build("cancelled", NOT_ENOUGH_REASON, "closed")

  const endsAt = event.startsAt.getTime() + event.durationMinutes * MINUTE_MS
  if (isClosed && endsAt <= now.getTime()) return build("done", formatPeople(count), "closed")

  const checkin = isClosed ? "closed" : event.checkinOpensAt <= now ? "open" : "not_open"
  if (isConfirmed) {
    const places = isFull ? "vagas preenchidas" : `${count} de ${max} vagas ocupadas`
    return build("confirmed", isClosed ? formatPeople(count) : places, checkin)
  }
  if (checkin === "not_open") {
    return build("pending", `check-in abre ${formatEventDateShort(event.checkinOpensAt)}`, checkin)
  }
  const missing = min - count
  return build("pending", missing === 1 ? "falta 1 check-in" : `faltam ${missing} check-ins`, checkin)
}

function formatPeople(count: number) {
  return count === 1 ? "1 participante" : `${count} participantes`
}
