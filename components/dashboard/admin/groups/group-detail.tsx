"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { ArrowLeft, MessageCircle } from "lucide-react"
import { toast } from "sonner"
import { GroupAvailabilityBadge } from "@/components/groups/group-availability"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { GROUP_FORMATS, GROUP_LEVELS, GROUP_PERIODS, optionLabel } from "@/lib/groups/options"
import { getGroupAvailability } from "@/lib/groups/status"
import { formatWhatsAppNumber } from "@/lib/whatsapp"
import { DeleteGroup } from "./delete-group"
import { GroupEvents } from "./group-events"
import { GroupForm, type GroupFormValues } from "./group-form"
import { GROUP_STATUS_LABELS, requestJson, type ResponsibleOption } from "./shared"

type Decision = "approve" | "reject" | "remove"

interface Membership {
  id: string
  profileId: string
  name: string
  email: string
  whatsapp: string
  level: string
  format: string
  periods: string[]
  message: string | null
  status: "pending" | "approved"
  requestedAt: string
}

interface GroupResponse {
  can_manage: boolean
  responsibles: ResponsibleOption[]
  group: GroupFormValues & { id: string; slug: string; max_members: number }
  memberships: Membership[]
}

const DONE: Record<Decision, string> = {
  approve: "Pedido aprovado",
  reject: "Pedido recusado",
  remove: "Membro removido",
}

const CONFIRMATIONS = {
  reject: {
    title: "Recusar pedido?",
    description: "A pessoa será avisada por e-mail e poderá fazer um novo pedido.",
    action: "Recusar",
  },
  remove: {
    title: "Remover do grupo?",
    description: "A vaga será liberada. Remova a pessoa também do grupo no WhatsApp. Ela não recebe aviso.",
    action: "Remover",
  },
}

function MembershipCard({ membership, children }: { membership: Membership; children: React.ReactNode }) {
  const periods = membership.periods.map((period) => optionLabel(GROUP_PERIODS, period)).join("; ")
  return (
    <li className="flex flex-col gap-3 p-4">
      <div>
        <h3 className="font-semibold">{membership.name}</h3>
        <p className="break-all text-sm text-muted-foreground">{membership.email}</p>
      </div>
      <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        <div><dt className="inline font-semibold">Nível: </dt><dd className="inline">{optionLabel(GROUP_LEVELS, membership.level)}</dd></div>
        <div><dt className="inline font-semibold">Participação: </dt><dd className="inline">{optionLabel(GROUP_FORMATS, membership.format)}</dd></div>
        <div><dt className="inline font-semibold">Horários: </dt><dd className="inline">{periods}</dd></div>
        <div><dt className="inline font-semibold">Pedido em: </dt><dd className="inline">{new Date(membership.requestedAt).toLocaleDateString("pt-BR")}</dd></div>
      </dl>
      {membership.message && (
        <p className="whitespace-pre-line rounded-lg bg-muted p-3 text-sm">{membership.message}</p>
      )}
      <div className="flex flex-wrap gap-2">
        {children}
        <Button asChild variant="outline">
          <a
            href={`https://wa.me/${formatWhatsAppNumber(membership.whatsapp)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle className="mr-1 h-4 w-4" aria-hidden="true" />
            WhatsApp<span className="sr-only"> de {membership.name}</span>
          </a>
        </Button>
      </div>
    </li>
  )
}

export function GroupDetail({ groupId }: { groupId: string }) {
  const [data, setData] = useState<GroupResponse | null>(null)
  const [error, setError] = useState("")
  const [busyId, setBusyId] = useState<string | null>(null)
  const [confirming, setConfirming] = useState<{
    membership: Membership
    decision: "reject" | "remove"
  } | null>(null)

  const load = useCallback(async () => {
    setError("")
    try {
      setData(await requestJson<GroupResponse>(`/api/admin/groups/${groupId}`))
    } catch (failure) {
      setError((failure as Error).message)
    }
  }, [groupId])

  useEffect(() => {
    void load()
  }, [load])

  async function decide(membership: Membership, decision: Decision) {
    setBusyId(membership.id)
    try {
      const result = await requestJson<{ email_sent: boolean | null }>(
        `/api/admin/groups/${groupId}/memberships/${membership.id}`,
        "PUT",
        { decision },
      )
      if (result.email_sent === false) {
        toast.warning(
          decision === "approve"
            ? `${DONE.approve}, mas o e-mail falhou. Avise a pessoa para usar “Crie sua senha” em Minhas Mentorias.`
            : `${DONE[decision]}, mas o e-mail falhou.`,
        )
      } else {
        toast.success(DONE[decision])
      }
    } catch (failure) {
      toast.error((failure as Error).message)
    }
    await load()
    setBusyId(null)
  }

  const backLink = (
    <Link href="/admin/groups" className="inline-flex items-center gap-1.5 self-start text-sm font-semibold hover:underline">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Todos os grupos
    </Link>
  )

  if (error) {
    return (
      <div className="flex flex-col gap-4">
        {backLink}
        <p role="alert">{error}</p>
        <Button variant="outline" onClick={() => void load()} className="self-start">Tentar novamente</Button>
      </div>
    )
  }

  if (!data) {
    return (
      <div role="status" aria-label="Carregando grupo" className="flex max-w-4xl flex-col gap-3">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-48 w-full" />
      </div>
    )
  }

  const { group, memberships } = data
  const pending = memberships.filter((item) => item.status === "pending")
  const members = memberships.filter((item) => item.status === "approved")
  const isPublic = group.status === "open" || group.status === "closed"
  const isFull = members.length >= group.max_members
  const confirmation = confirming && CONFIRMATIONS[confirming.decision]

  return (
    <div className="flex max-w-4xl flex-col gap-5">
      {backLink}
      <div className="flex flex-col gap-2">
        <h2 className="text-2xl font-bold">{group.name}</h2>
        {isPublic ? (
          <>
            <GroupAvailabilityBadge
              availability={getGroupAvailability({
                status: group.status,
                maxMembers: group.max_members,
                memberCount: members.length,
              })}
            />
            <Link href={`/grupos/${group.slug}`} target="_blank" className="self-start text-sm font-semibold text-primary underline">
              Ver no site
            </Link>
          </>
        ) : (
          <Badge variant="outline" className="self-start">
            {GROUP_STATUS_LABELS[group.status]}: não aparece no site
          </Badge>
        )}
      </div>

      <Tabs defaultValue="requests">
        <TabsList className="h-auto flex-wrap">
          <TabsTrigger value="requests">Pedidos ({pending.length})</TabsTrigger>
          <TabsTrigger value="members">Membros ({members.length})</TabsTrigger>
          <TabsTrigger value="events">Eventos</TabsTrigger>
          <TabsTrigger value="settings">Dados</TabsTrigger>
        </TabsList>

        <TabsContent value="requests" className="flex flex-col gap-3">
          {isFull && pending.length > 0 && (
            <p role="status" className="rounded-lg border border-warning/60 bg-warning-soft p-3 text-sm text-warning">
              As vagas estão preenchidas. Para aprovar, aumente o máximo em Dados.
            </p>
          )}
          {pending.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">Nenhum pedido em análise.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border">
              {pending.map((membership) => (
                <MembershipCard key={membership.id} membership={membership}>
                  <Button
                    disabled={busyId !== null || isFull}
                    onClick={() => void decide(membership, "approve")}
                  >
                    Aprovar<span className="sr-only"> {membership.name}</span>
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busyId !== null}
                    onClick={() => setConfirming({ membership, decision: "reject" })}
                  >
                    Recusar<span className="sr-only"> {membership.name}</span>
                  </Button>
                </MembershipCard>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="members">
          {members.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">Nenhum membro ainda.</p>
          ) : (
            <ul className="divide-y divide-border rounded-lg border">
              {members.map((membership) => (
                <MembershipCard key={membership.id} membership={membership}>
                  <Button
                    variant="outline"
                    disabled={busyId !== null}
                    onClick={() => setConfirming({ membership, decision: "remove" })}
                  >
                    Remover<span className="sr-only"> {membership.name}</span>
                  </Button>
                </MembershipCard>
              ))}
            </ul>
          )}
        </TabsContent>

        <TabsContent value="events" className="pt-2">
          <GroupEvents groupId={group.id} members={members} />
        </TabsContent>

        <TabsContent value="settings" className="pt-2">
          <GroupForm
            groupId={group.id}
            initial={{
              name: group.name,
              language: group.language,
              description: group.description,
              max_members: group.max_members,
              status: group.status,
              whatsapp_invite_url: group.whatsapp_invite_url,
              responsible_id: group.responsible_id,
            }}
            responsibles={data.responsibles}
            canManage={data.can_manage}
            onSaved={() => {
              toast.success("Grupo atualizado")
              void load()
            }}
          />
          {data.can_manage && <DeleteGroup groupId={group.id} name={group.name} />}
        </TabsContent>
      </Tabs>

      <AlertDialog open={Boolean(confirming)} onOpenChange={(open) => !open && setConfirming(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmation?.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirming?.membership.name}. {confirmation?.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => confirming && void decide(confirming.membership, confirming.decision)}
            >
              {confirmation?.action}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
