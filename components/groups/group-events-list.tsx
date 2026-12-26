import Link from "next/link"
import { ArrowRight } from "lucide-react"
import { EventStatusBadge } from "@/components/groups/event-status"
import { EventSummary } from "@/components/groups/event-summary"
import type { PublicEvent } from "@/lib/groups/event-queries"

export function GroupEventsList({ events }: { events: PublicEvent[] }) {
  return (
    <ul className="flex flex-col gap-4">
      {events.map((event) => (
        <li key={event.id} className="surface-card flex flex-col items-start gap-3 p-5">
          <h3 className="text-xl font-bold leading-snug">{event.title}</h3>
          <EventStatusBadge status={event.status} />
          <EventSummary event={event} />
          <Link
            href={`/grupos/eventos/${event.id}`}
            className="inline-flex min-h-11 items-center gap-1.5 font-bold text-primary underline decoration-2 underline-offset-4"
          >
            Ver o evento
            <span className="sr-only">: {event.title}</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  )
}
