"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { CheckCircle2, ExternalLink, Hourglass, MessageCircle } from "lucide-react"
import { EloMascot } from "@/components/elo-mascot"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import type { MemberGroup } from "@/lib/groups/queries"

export function MemberGroups({ groups }: { groups: MemberGroup[] }) {
  const router = useRouter()
  const [leaving, setLeaving] = useState<MemberGroup | null>(null)
  const [error, setError] = useState("")

  async function handleLeave(group: MemberGroup) {
    setError("")
    try {
      const res = await fetch(`/api/minhas-mentorias/groups/${group.id}`, { method: "DELETE" })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        setError(data?.error || "Não foi possível concluir. Tente novamente.")
        return
      }
      router.refresh()
    } catch {
      setError("Falha de conexão. Tente novamente.")
    }
  }

  if (groups.length === 0) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col items-center gap-3 px-4 py-12 text-center">
        <EloMascot pose="vazio" height={140} />
        <p className="text-lg text-muted-foreground">Você ainda não participa de nenhum grupo.</p>
        <Link href="/grupos" className="btn btn-primary">Conhecer os grupos</Link>
      </div>
    )
  }

  const isMember = leaving?.status === "approved"

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4 px-4 py-6">
      {error && <p role="alert" className="font-semibold text-destructive">{error}</p>}

      <ul className="flex flex-col gap-4">
        {groups.map((group) => {
          const approved = group.status === "approved"
          const StatusIcon = approved ? CheckCircle2 : Hourglass
          return (
            <li key={group.id} className="surface-card flex flex-col gap-3 p-5">
              <h2 className="text-xl font-bold">
                <Link href={`/grupos/${group.groupSlug}`} className="hover:underline">
                  {group.groupName}
                </Link>
              </h2>
              <p className="flex items-center gap-2 font-semibold">
                <StatusIcon
                  className={approved ? "h-5 w-5 shrink-0 text-success" : "h-5 w-5 shrink-0 text-warning"}
                  aria-hidden="true"
                />
                {approved ? "Você participa" : "Pedido em análise"}
              </p>

              {!approved && (
                <p className="text-base text-muted-foreground">A resposta chega por e-mail.</p>
              )}
              {approved && !group.whatsappInviteUrl && (
                <p className="text-base text-muted-foreground">
                  O convite do WhatsApp ainda não foi liberado. Volte em breve.
                </p>
              )}
              {group.whatsappInviteUrl && (
                <a
                  href={group.whatsappInviteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                >
                  <MessageCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
                  Entrar no grupo do WhatsApp
                  <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
              )}

              <button
                type="button"
                onClick={() => setLeaving(group)}
                className="min-h-11 self-start font-semibold text-muted-foreground underline underline-offset-4 hover:text-foreground"
              >
                {approved ? "Sair do grupo" : "Desistir do pedido"}
                <span className="sr-only">: {group.groupName}</span>
              </button>
            </li>
          )
        })}
      </ul>

      <Link
        href="/grupos"
        className="inline-flex min-h-11 items-center self-start font-bold text-primary underline decoration-2 underline-offset-4"
      >
        Conhecer outros grupos
      </Link>

      <AlertDialog open={Boolean(leaving)} onOpenChange={(open) => !open && setLeaving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isMember ? "Sair do grupo?" : "Desistir do pedido?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isMember
                ? "Sua vaga será liberada. Para voltar, será preciso fazer um novo pedido. Saia também do grupo no WhatsApp."
                : "Você poderá fazer um novo pedido enquanto o grupo estiver aberto."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={() => leaving && void handleLeave(leaving)}>
              {isMember ? "Sair do grupo" : "Desistir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
