import { cache } from "react"
import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { GroupAvailabilityBadge } from "@/components/groups/group-availability"
import { GroupEventsList } from "@/components/groups/group-events-list"
import { GroupRequestForm } from "@/components/groups/group-request-form"
import { ParticipationFormats } from "@/components/groups/participation-formats"
import { PageViewTracker } from "@/components/page-view-tracker"
import { listUpcomingEvents } from "@/lib/groups/event-queries"
import { GROUP_LANGUAGES } from "@/lib/groups/options"
import { getPublicGroup, listMemberGroups } from "@/lib/groups/queries"
import { settleEvents } from "@/lib/groups/settle-events"
import { SITE_URL } from "@/lib/site"
import { getMenteeAccessSession } from "@/lib/utils/mentee-access"
import { getProfileByEmail } from "@/lib/utils/mentee-resume"

type Props = { params: Promise<{ slug: string }> }

const loadGroup = cache(getPublicGroup)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const group = await loadGroup((await params).slug)
  if (!group) return { title: "Grupo não encontrado" }
  const description = group.description.slice(0, 160)
  const path = `/grupos/${group.slug}`
  return {
    title: group.name,
    description,
    alternates: { canonical: path },
    openGraph: { title: group.name, description, url: `${SITE_URL}${path}`, type: "website" },
  }
}

export default async function GrupoPage({ params }: Props) {
  const group = await loadGroup((await params).slug)
  if (!group) notFound()

  await settleEvents({ groupId: group.id })
  const [events, session] = await Promise.all([
    listUpcomingEvents(group.id),
    getMenteeAccessSession(),
  ])
  const [profile, memberGroups] = session
    ? await Promise.all([getProfileByEmail(session.email), listMemberGroups(session.email)])
    : [null, []]
  const membership = memberGroups.find((item) => item.groupSlug === group.slug)

  return (
    <div className="flex max-w-3xl flex-col gap-10">
      <PageViewTracker path={`/grupos/${group.slug}`} />

      <div className="flex flex-col gap-4">
        <Link
          href="/grupos"
          className="self-start font-bold text-primary underline decoration-2 underline-offset-4"
        >
          Todos os grupos
        </Link>
        <div>
          {group.language && (
            <p lang={group.language} aria-hidden="true" className="title-display text-2xl text-primary">
              {GROUP_LANGUAGES[group.language].greeting}
            </p>
          )}
          <h1 className="title-display text-balance text-3xl sm:text-5xl">{group.name}</h1>
        </div>
        <GroupAvailabilityBadge availability={group.availability} />
        <p className="whitespace-pre-line text-lg leading-relaxed text-muted-foreground">
          {group.description}
        </p>
      </div>

      <section aria-labelledby="formatos-title" className="flex flex-col gap-4">
        <h2 id="formatos-title" className="title-display text-2xl">
          Como são os encontros
        </h2>
        <ParticipationFormats />
        <p className="text-base text-muted-foreground">
          O check-in abre 24 horas antes e encerra 1 hora antes. O encontro só é confirmado com o
          mínimo de participantes. No online, o link aparece para quem fez
          check-in.
        </p>
      </section>

      <section aria-labelledby="eventos-title" className="flex flex-col gap-4">
        <h2 id="eventos-title" className="title-display text-2xl">
          Próximos encontros
        </h2>
        {events.length > 0 ? (
          <GroupEventsList events={events} />
        ) : (
          <p className="text-lg text-muted-foreground">Nenhum encontro marcado no momento.</p>
        )}
      </section>

      <section aria-labelledby="pedido-title" className="surface-card p-5 sm:p-8">
        <h2 id="pedido-title" className="title-display text-2xl">
          Pedir para participar
        </h2>
        {membership ? (
          <div className="mt-3 flex flex-col items-start gap-4">
            <p className="text-lg">
              {membership.status === "approved"
                ? "Você já participa deste grupo."
                : "Seu pedido está em análise. A resposta chega por e-mail."}
            </p>
            <Link href="/minhas-mentorias/grupos" className="btn btn-primary">
              Ver meus grupos
            </Link>
          </div>
        ) : group.availability.isOpen ? (
          <GroupRequestForm
            groupId={group.id}
            isLoggedIn={Boolean(session)}
            initial={{
              name: profile?.fullName ?? "",
              email: session?.email ?? "",
              whatsapp: profile?.whatsapp ?? "",
            }}
          />
        ) : (
          <p className="mt-3 text-lg text-muted-foreground">
            Este grupo está fechado: {group.availability.detail}.
          </p>
        )}
      </section>
    </div>
  )
}
