"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { clearLocalBookingDraft } from "@/lib/offline/booking-draft-store"

export interface DraftRequest {
  id: string
  token: string
  topicName: string
  /** Ex.: "10/12 às 20:00" */
  scheduleLabel: string | null
  /** Prazo da reserva, ou null se o horário já foi liberado */
  holdLabel: string | null
  missing: string[]
}

export function DraftRequestCard({ draft }: { draft: DraftRequest }) {
  const router = useRouter()
  const [discarding, setDiscarding] = useState(false)

  async function discard() {
    setDiscarding(true)
    try {
      const res = await fetch("/api/booking/draft", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${draft.token}` },
      })
      if (!res.ok) throw new Error()
      await clearLocalBookingDraft()
      router.refresh()
    } catch {
      toast.error("Não foi possível descartar. Tente de novo.")
      setDiscarding(false)
    }
  }

  return (
    <section
      aria-label="Solicitação não enviada"
      className="flex flex-col gap-3 rounded-2xl border border-primary/50 bg-primary/5 p-4"
    >
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold text-foreground">Falta pouco para enviar</h2>
        <p className="text-sm text-foreground">
          {[draft.topicName, draft.scheduleLabel].filter(Boolean).join(" · ")}
        </p>
        <p className="text-sm text-muted-foreground">
          {draft.missing.length > 0
            ? `Falta: ${draft.missing.join(" e ")}. `
            : "Falta só confirmar o envio. "}
          {draft.scheduleLabel &&
            (draft.holdLabel
              ? `Horário reservado até ${draft.holdLabel}.`
              : "A reserva do horário venceu; ele pode ter sido ocupado.")}
        </p>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button asChild className="min-h-12 rounded-xl text-base font-semibold sm:px-8">
          <Link href={`/minhas-mentorias/solicitacao/${draft.id}`}>Continuar</Link>
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" className="min-h-12" disabled={discarding}>
              {discarding ? "Descartando..." : "Descartar"}
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Descartar esta solicitação?</AlertDialogTitle>
              <AlertDialogDescription>
                O que você preencheu será apagado e o horário, liberado.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Manter</AlertDialogCancel>
              <AlertDialogAction onClick={() => void discard()}>Descartar</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </section>
  )
}
