"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { requestJson } from "./shared"

/** Exclusão definitiva. Pede o nome do grupo, porque leva junto os dados de todos os membros. */
export function DeleteGroup({ groupId, name }: { groupId: string; name: string }) {
  const router = useRouter()
  const [typed, setTyped] = useState("")
  const [deleting, setDeleting] = useState(false)

  async function handleDelete() {
    setDeleting(true)
    try {
      await requestJson(`/api/admin/groups/${groupId}`, "DELETE")
      toast.success("Grupo excluído")
      router.push("/admin/groups")
    } catch (failure) {
      toast.error((failure as Error).message)
      setDeleting(false)
    }
  }

  return (
    <section aria-labelledby="delete-group-title" className="mt-8 flex max-w-2xl flex-col items-start gap-3 rounded-lg border border-destructive/60 p-4">
      <h3 id="delete-group-title" className="font-semibold">Excluir grupo</h3>
      <p className="text-sm text-muted-foreground">
        Apaga para sempre o grupo, os pedidos, os membros, os eventos e os check-ins. As contas das
        pessoas continuam. Para só tirar do site, mude a situação para Arquivado.
      </p>
      <AlertDialog onOpenChange={() => setTyped("")}>
        <AlertDialogTrigger asChild>
          <Button variant="destructive" disabled={deleting}>{deleting ? "Excluindo..." : "Excluir grupo"}</Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir {name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Não é possível desfazer. Quem fez check-in em um evento futuro recebe um e-mail de cancelamento.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="delete-group-name">Para confirmar, digite o nome do grupo: {name}</Label>
            <Input
              id="delete-group-name"
              autoComplete="off"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
            />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction disabled={typed.trim() !== name.trim()} onClick={() => void handleDelete()}>
              Excluir para sempre
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}
