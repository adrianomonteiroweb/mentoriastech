"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { CheckCircle2, ExternalLink, MapPin, Video } from "lucide-react"
import type { EventStatus } from "@/lib/groups/event-status"
import type { MemberEventAccess } from "@/lib/groups/event-queries"

interface EventCheckInProps {
  event: { id: string; title: string; format: "online" | "in_person"; status: EventStatus }
  access: MemberEventAccess
}

/** Check-in e, para quem já fez, o link ou o endereço do encontro. */
export function EventCheckIn({ event, access }: EventCheckInProps) {
  const router = useRouter()
  const [sending, setSending] = useState(false)
  const [refreshing, startRefresh] = useTransition()
  const [error, setError] = useState("")
  const busy = sending || refreshing
  const { status } = event
  const { checkedIn, meetingUrl, address } = access

  async function change(method: "POST" | "DELETE") {
    setSending(true)
    setError("")
    try {
      const res = await fetch(`/api/minhas-mentorias/group-events/${event.id}/check-in`, { method })
      if (!res.ok) {
        const data = await res.json().catch(() => null)
        setError(data?.error || "Não foi possível concluir. Tente novamente.")
      }
      startRefresh(() => router.refresh())
    } catch {
      setError("Falha de conexão. Tente novamente.")
    }
    setSending(false)
  }

  if (status.key === "cancelled" || status.key === "done") {
    return (
      <p className="text-lg">
        {status.key === "cancelled" ? "Este encontro não vai acontecer." : "Este encontro já aconteceu."}
      </p>
    )
  }

  const isOpen = status.checkin === "open"
  return (
    <div className="flex flex-col items-start gap-4">
      <div role="status" className="flex flex-col gap-2">
        {checkedIn && (
          <p className="flex items-center gap-2 text-lg font-bold">
            <CheckCircle2 className="h-6 w-6 shrink-0 text-success" aria-hidden="true" />
            Seu check-in está feito
          </p>
        )}
        <p className="text-base text-muted-foreground">{getHint(event, access)}</p>
      </div>

      {meetingUrl && (
        <a href={meetingUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
          <Video className="h-5 w-5 shrink-0" aria-hidden="true" />
          Entrar na reunião
          <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
        </a>
      )}
      {address && (
        <p className="flex items-start gap-2 text-lg">
          <MapPin className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          {address}
        </p>
      )}

      {error && <p role="alert" className="font-semibold text-destructive">{error}</p>}
      {isOpen && !checkedIn && !status.isFull && (
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void change("POST")}>
          {busy ? "Enviando..." : "Fazer check-in"}
          <span className="sr-only">: {event.title}</span>
        </button>
      )}
      {checkedIn && status.checkin !== "closed" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => void change("DELETE")}
          className="min-h-11 font-semibold text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          {busy ? "Enviando..." : "Desfazer check-in"}
          <span className="sr-only">: {event.title}</span>
        </button>
      )}
    </div>
  )
}

function getHint({ status, format }: EventCheckInProps["event"], access: MemberEventAccess): string {
  const isOnline = format === "online"
  if (status.checkin === "closed") {
    if (!access.checkedIn) return "O check-in foi encerrado."
    if (isOnline) return access.meetingUrl ? "O encontro está confirmado." : "O encontro está confirmado. O link está sendo preparado: volte em alguns minutos."
    return access.address ? "O encontro está confirmado." : "O encontro está confirmado. O endereço será informado em breve."
  }
  if (access.checkedIn) {
    return isOnline
      ? "O link da reunião aparece aqui quando o check-in encerrar, se houver o mínimo de participantes."
      : "O encontro acontece se houver o mínimo de participantes quando o check-in encerrar."
  }
  if (status.checkin === "not_open") return `Aguarde: ${status.detail}.`
  if (status.isFull) return "As vagas deste encontro estão preenchidas."
  return "Vai participar? Faça o check-in para ajudar a confirmar o encontro."
}
