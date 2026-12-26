import { cache } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { EventCheckIn } from "@/components/groups/event-check-in"
import { EventLoginForm } from "@/components/groups/event-login-form"
import { EventStatusBadge } from "@/components/groups/event-status"
import { EventSummary } from "@/components/groups/event-summary"
import { getMemberEventAccess, getPublicEvent } from "@/lib/groups/event-queries"
import { formatEventDate, formatEventDateShort } from "@/lib/groups/event-time"
import { isUuid } from "@/lib/groups/events"
import { settleEvents } from "@/lib/groups/settle-events"
import { getMenteeAccessSession } from "@/lib/utils/mentee-access"

type Props = { params: Promise<{ id: string }> }

const loadEvent = cache(async (id: string) => {
  if (!isUuid(id)) return null
  await settleEvents({ eventId: id })
  return getPublicEvent(id)
})

/** A prévia no WhatsApp mostra só dados públicos. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const event = await loadEvent((await params).id)
  if (!event) return { title: "Evento não encontrado" }
  const description = `${event.groupName}: ${formatEventDate(event.startsAt)}. Faça seu check-in.`
  return {
    title: event.title,
    description,
    robots: { index: false },
    openGraph: { title: event.title, description, type: "website" },
  }
}

export default async function EventoPage({ params }: Props) {
  const event = await loadEvent((await params).id)
  if (!event) notFound()

  const session = await getMenteeAccessSession()
  const access = session && (await getMemberEventAccess(session.email, [event.id])).get(event.id)
  const isOver = event.status.key === "cancelled" || event.status.key === "done"
  const groupHref = `/grupos/${event.groupSlug}`

  return (
    <div className="flex max-w-3xl flex-col gap-8">
      <div className="flex flex-col gap-4">
        <Link
          href={groupHref}
          className="self-start font-bold text-primary underline decoration-2 underline-offset-4"
        >
          {event.groupName}
        </Link>
        <h1 className="title-display text-balance text-3xl sm:text-5xl">{event.title}</h1>
        <EventStatusBadge status={event.status} />
        <EventSummary event={event} />
        {event.description && (
          <p className="whitespace-pre-line text-lg leading-relaxed text-muted-foreground">
            {event.description}
          </p>
        )}
      </div>

      <section aria-labelledby="checkin-title" className="surface-card p-5 sm:p-8">
        <h2 id="checkin-title" className="title-display text-2xl">Check-in</h2>
        {!isOver && (
          <p className="mb-4 mt-2 text-base text-muted-foreground">
            De {formatEventDateShort(event.checkinOpensAt)} até {formatEventDateShort(event.checkinClosesAt)}.
          </p>
        )}
        {access?.membership === "approved" ? (
          <EventCheckIn
            event={{ id: event.id, title: event.title, format: event.format, status: event.status }}
            access={access}
          />
        ) : isOver ? (
          <p className="mt-3 text-lg">
            {event.status.key === "cancelled"
              ? "Este encontro não vai acontecer."
              : "Este encontro já aconteceu."}
          </p>
        ) : session ? (
          <div className="flex flex-col items-start gap-4">
            <p className="text-lg">
              {access?.membership === "pending"
                ? "Seu pedido para participar do grupo está em análise. O check-in é liberado depois da aprovação."
                : "O check-in é só para membros do grupo."}
            </p>
            {access?.membership !== "pending" && (
              <Link href={groupHref} className="btn btn-primary">Pedir para participar</Link>
            )}
          </div>
        ) : (
          <>
            <p className="text-lg">Já é membro do grupo? Entre com seu e-mail e sua senha.</p>
            <EventLoginForm eventId={event.id} />
            <p className="mt-4 text-base">
              Ainda não participa?{" "}
              <Link href={groupHref} className="font-bold text-primary underline decoration-2 underline-offset-4">
                Conheça o grupo
              </Link>
            </p>
          </>
        )}
      </section>
    </div>
  )
}
