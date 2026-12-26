import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { MemberEvents } from "@/components/minhas-mentorias/member-events"
import { MemberGroups } from "@/components/minhas-mentorias/member-groups"
import { MentoriasShell } from "@/components/minhas-mentorias/layout/mentorias-shell"
import { listMemberEvents } from "@/lib/groups/event-queries"
import { listMemberGroups } from "@/lib/groups/queries"
import { settleEvents } from "@/lib/groups/settle-events"
import { getMenteeAccessSession } from "@/lib/utils/mentee-access"
import { withNext } from "@/lib/utils/safe-next"

export const dynamic = "force-dynamic"
export const metadata: Metadata = { title: "Meus grupos" }

export default async function MeusGruposPage() {
  const session = await getMenteeAccessSession()
  if (!session) redirect(withNext("/minhas-mentorias", "/minhas-mentorias/grupos"))

  await settleEvents({ memberEmail: session.email })
  const [events, groups] = await Promise.all([
    listMemberEvents(session.email),
    listMemberGroups(session.email),
  ])

  return (
    <MentoriasShell email={session.email} title="Meus grupos">
      <MemberEvents items={events} />
      <MemberGroups groups={groups} />
    </MentoriasShell>
  )
}
