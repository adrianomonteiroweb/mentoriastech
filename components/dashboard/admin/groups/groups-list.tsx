"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { ChevronRight, Plus } from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Skeleton } from "@/components/ui/skeleton"
import type { GroupStatus } from "@/lib/groups/status"
import { GroupForm } from "./group-form"
import { Places } from "./places"
import { GROUP_STATUS_LABELS, requestJson, type ResponsibleOption } from "./shared"

interface GroupsResponse {
  can_manage: boolean
  responsibles: ResponsibleOption[]
  data: {
    id: string
    name: string
    status: GroupStatus
    maxMembers: number
    memberCount: number
    pendingCount: number
    responsibleName: string | null
  }[]
}

export function GroupsList() {
  const [groups, setGroups] = useState<GroupsResponse | null>(null)
  const [error, setError] = useState("")
  const [creating, setCreating] = useState(false)

  const load = useCallback(async () => {
    setError("")
    try {
      setGroups(await requestJson<GroupsResponse>("/api/admin/groups"))
    } catch (failure) {
      setError((failure as Error).message)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  if (error) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3">
        {error}
        <Button variant="outline" onClick={() => void load()}>Tentar novamente</Button>
      </div>
    )
  }

  if (!groups) {
    return (
      <div className="flex max-w-4xl flex-col gap-3" role="status" aria-label="Carregando grupos">
        {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}
      </div>
    )
  }

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      {groups.can_manage && (
        <Button onClick={() => setCreating(true)} className="self-end">
          <Plus className="mr-1 h-4 w-4" aria-hidden="true" /> Novo grupo
        </Button>
      )}

      {groups.data.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">
          {groups.can_manage ? "Nenhum grupo cadastrado." : "Você ainda não é responsável por nenhum grupo."}
        </p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border">
          {groups.data.map((group) => (
            <li key={group.id}>
              <Link href={`/admin/groups/${group.id}`} className="flex items-center gap-3 p-4 hover:bg-muted">
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{group.name}</span>
                    <Badge variant="outline">{GROUP_STATUS_LABELS[group.status]}</Badge>
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    {group.memberCount} de {group.maxMembers} vagas preenchidas · Responsável:{" "}
                    {group.responsibleName ?? "só o admin"}
                  </span>
                </span>
                {group.pendingCount > 0 && (
                  <Badge className="shrink-0">
                    {group.pendingCount} {group.pendingCount === 1 ? "pedido" : "pedidos"}
                  </Badge>
                )}
                <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}

      {groups.can_manage && <Places />}

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Novo grupo</DialogTitle>
            <DialogDescription>Em rascunho, ele só aparece aqui no painel.</DialogDescription>
          </DialogHeader>
          <GroupForm
            responsibles={groups.responsibles}
            canManage={groups.can_manage}
            onSaved={() => {
              setCreating(false)
              toast.success("Grupo criado")
              void load()
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  )
}
