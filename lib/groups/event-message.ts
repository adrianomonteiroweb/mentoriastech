import { formatPlace, PLACE_PENDING, type EventPlace } from "@/lib/groups/place-format"
import { formatEventDate, formatEventDateShort } from "@/lib/groups/event-time"

/** Mensagem pronta para o grupo do WhatsApp. O link é igual para todos. */
export function buildEventMessage(event: {
  title: string
  startsAt: Date | string
  format: "online" | "in_person"
  place: EventPlace | null
  minParticipants: number
  maxParticipants: number
  checkinClosesAt: Date | string
  status: { label: string; detail: string }
  url: string
}): string {
  const place =
    event.format === "online"
      ? "Online, pelo Google Meet"
      : event.place
        ? `Presencial: ${formatPlace(event.place)}`
        : PLACE_PENDING
  return [
    `*${event.title}*`,
    `${formatEventDate(event.startsAt)} (horário de Fortaleza)`,
    place,
    "",
    `Situação: ${event.status.label}${event.status.detail ? `, ${event.status.detail}` : ""}`,
    `Participantes: mínimo ${event.minParticipants}, máximo ${event.maxParticipants}`,
    `Check-in até ${formatEventDateShort(event.checkinClosesAt)}`,
    "",
    "Entre com seu e-mail e sua senha para fazer o check-in:",
    event.url,
  ].join("\n")
}
