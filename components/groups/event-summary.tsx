import { CalendarDays, MapPin, Users, Video } from "lucide-react"
import { EventPlaceDetails } from "@/components/groups/event-place"
import type { PublicEvent } from "@/lib/groups/event-queries"
import { formatEventDate } from "@/lib/groups/event-time"

/** Quando, onde e para quantas pessoas. Só dados públicos. */
export function EventSummary({ event }: { event: PublicEvent }) {
  const isOnline = event.format === "online"
  const PlaceIcon = isOnline ? Video : MapPin
  return (
    <ul className="flex flex-col gap-2 text-base">
      <li className="flex items-start gap-2">
        <CalendarDays className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        <span>
          <span className="font-semibold">{formatEventDate(event.startsAt)}</span>, {event.durationMinutes} min
          <span className="block text-muted-foreground">Horário de Fortaleza</span>
        </span>
      </li>
      <li className="flex items-start gap-2">
        <PlaceIcon className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        {isOnline ? "Online, pelo Google Meet" : <EventPlaceDetails place={event.place} />}
      </li>
      <li className="flex items-start gap-2">
        <Users className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
        Mínimo de {event.minParticipants} e máximo de {event.maxParticipants} participantes
      </li>
    </ul>
  )
}
