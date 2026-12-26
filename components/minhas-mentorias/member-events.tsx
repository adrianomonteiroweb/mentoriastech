import Link from "next/link"
import { EventCheckIn } from "@/components/groups/event-check-in"
import { EventStatusBadge } from "@/components/groups/event-status"
import { EventSummary } from "@/components/groups/event-summary"
import type { MemberEvent } from "@/lib/groups/event-queries"

/** Primeiro o que espera resposta; depois os próximos encontros. */
export function MemberEvents({ items }: { items: MemberEvent[] }) {
  const awaiting = items.filter(
    ({ event, access }) => event.status.checkin === "open" && !access.checkedIn && !event.status.isFull,
  )
  const others = items.filter((item) => !awaiting.includes(item))

  return (
    <>
      <EventSection id="aguardando" title="Faça seu check-in" items={awaiting} />
      <EventSection id="proximos" title="Próximos encontros" items={others} />
    </>
  )
}

function EventSection({ id, title, items }: { id: string; title: string; items: MemberEvent[] }) {
  if (items.length === 0) return null
  return (
    <section aria-labelledby={id} className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 pt-6">
      <h2 id={id} className="title-display text-2xl">{title}</h2>
      <ul className="flex flex-col gap-4">
        {items.map(({ event, access }) => (
          <li key={event.id} className="surface-card flex flex-col gap-3 p-5">
            <div>
              <p className="text-base text-muted-foreground">{event.groupName}</p>
              <h3 className="text-xl font-bold">
                <Link href={`/grupos/eventos/${event.id}`} className="hover:underline">{event.title}</Link>
              </h3>
            </div>
            <EventStatusBadge status={event.status} />
            <EventSummary event={event} />
            <EventCheckIn
              event={{ id: event.id, title: event.title, format: event.format, status: event.status }}
              access={access}
            />
          </li>
        ))}
      </ul>
    </section>
  )
}
