"use client"

import { useCallback, useEffect, useState } from "react"
import { Copy, MessageCircle, Plus, TriangleAlert } from "lucide-react"
import { toast } from "sonner"
import { EventStatusBadge } from "@/components/groups/event-status"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { buildEventMessage } from "@/lib/groups/event-message"
import { formatEventDate } from "@/lib/groups/event-time"
import { formatPlace } from "@/lib/groups/place-format"
import { EventForm } from "./event-form"
import { requestJson, type AdminEvent } from "./shared"

interface Member {
  profileId: string
  name: string
}

type Confirming = { event: AdminEvent; kind: "close" | "cancel" | "delete" }

const CONFIRMATIONS = {
  close: {
    title: "Encerrar o check-in agora?",
    description:
      "Com o mínimo de participantes, o evento é confirmado e o link da reunião é criado. Sem o mínimo, ele é cancelado. Quem fez check-in recebe um e-mail.",
    action: "Encerrar check-in",
    done: "Check-in encerrado",
  },
  cancel: {
    title: "Cancelar o evento?",
    description: "Ele continua no histórico como cancelado, e quem fez check-in recebe um e-mail com o motivo.",
    action: "Cancelar evento",
    done: "Evento cancelado",
  },
  delete: {
    title: "Excluir o evento?",
    description:
      "O evento e os check-ins são apagados para sempre. Se ele ainda não aconteceu, quem fez check-in recebe um e-mail de cancelamento. As outras datas da repetição continuam.",
    action: "Excluir para sempre",
    done: "Evento excluído",
  },
}

export function GroupEvents({ groupId, members }: { groupId: string; members: Member[] }) {
  const [events, setEvents] = useState<AdminEvent[] | null>(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [editing, setEditing] = useState<AdminEvent | "new" | null>(null)
  const [confirming, setConfirming] = useState<Confirming | null>(null)
  const [reason, setReason] = useState("")
  const url = `/api/admin/groups/${groupId}/events`

  const load = useCallback(async () => {
    setError("")
    try {
      setEvents((await requestJson<{ data: AdminEvent[] }>(url)).data)
    } catch (failure) {
      setError((failure as Error).message)
    }
  }, [url])

  useEffect(() => {
    void load()
  }, [load])

  async function run(event: AdminEvent, message: string, body: unknown, method = "POST") {
    setBusy(true)
    try {
      await requestJson(`${url}/${event.id}`, method, body)
      toast.success(message)
    } catch (failure) {
      toast.error((failure as Error).message)
    }
    await load()
    setBusy(false)
  }

  function confirm({ event, kind }: Confirming) {
    const { done } = CONFIRMATIONS[kind]
    if (kind === "delete") return run(event, done, undefined, "DELETE")
    if (kind === "close") return run(event, done, { action: "close_checkin" })
    return run(event, done, { action: "cancel", reason })
  }

  if (error) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p role="alert">{error}</p>
        <Button variant="outline" onClick={() => void load()}>Tentar novamente</Button>
      </div>
    )
  }
  if (!events) {
    return <div role="status" aria-label="Carregando eventos"><Skeleton className="h-40 w-full" /></div>
  }

  const isPast = (event: AdminEvent) =>
    new Date(event.starts_at).getTime() + event.duration_minutes * 60_000 < Date.now()
  const upcoming = events.filter((event) => !isPast(event))
  const past = events.filter(isPast).reverse()
  const confirmation = confirming && CONFIRMATIONS[confirming.kind]

  const renderList = (items: AdminEvent[]) => (
    <ul className="divide-y divide-border rounded-lg border">
      {items.map((event) => (
        <EventItem
          key={event.id}
          event={event}
          isPast={isPast(event)}
          members={members}
          busy={busy}
          onAction={(message, body) => void run(event, message, body)}
          onEdit={() => setEditing(event)}
          onConfirm={(kind) => {
            setReason("")
            setConfirming({ event, kind })
          }}
        />
      ))}
    </ul>
  )

  return (
    <div className="flex flex-col gap-4">
      <Button className="self-start" onClick={() => setEditing("new")}>
        <Plus className="mr-1 h-4 w-4" aria-hidden="true" /> Novo evento
      </Button>
      {upcoming.length > 0 ? (
        renderList(upcoming)
      ) : (
        <p className="py-8 text-center text-muted-foreground">Nenhum evento marcado.</p>
      )}
      {past.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2 font-semibold">
            Anteriores, últimos 90 dias ({past.length})
          </summary>
          {renderList(past)}
        </details>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing === "new" ? "Novo evento" : "Editar evento"}</DialogTitle>
            <DialogDescription>
              O check-in abre 24 horas antes e encerra 1 hora antes do início.
            </DialogDescription>
          </DialogHeader>
          {editing && (
            <EventForm
              groupId={groupId}
              event={editing === "new" ? undefined : editing}
              onCancel={() => setEditing(null)}
              onSaved={(message) => {
                toast.success(message)
                setEditing(null)
                void load()
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirming !== null} onOpenChange={(open) => !open && setConfirming(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmation?.title}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirming?.event.title}, {confirming && formatEventDate(confirming.event.starts_at)}.{" "}
              {confirmation?.description}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {confirming?.kind === "cancel" && (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="event-cancel-reason">Motivo</Label>
              <Input
                id="event-cancel-reason"
                maxLength={200}
                value={reason}
                onChange={(change) => setReason(change.target.value)}
                aria-describedby="event-cancel-hint"
              />
              <p id="event-cancel-hint" className="text-sm text-muted-foreground">Aparece no site e no e-mail.</p>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction
              disabled={confirming?.kind === "cancel" && reason.trim().length < 3}
              onClick={() => confirming && void confirm(confirming)}
            >
              {confirmation?.action}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

interface EventItemProps {
  event: AdminEvent
  isPast: boolean
  members: Member[]
  busy: boolean
  onAction: (message: string, body: unknown) => void
  onEdit: () => void
  onConfirm: (kind: Confirming["kind"]) => void
}

function EventItem({ event, isPast, members, busy, onAction, onEdit, onConfirm }: EventItemProps) {
  const isCancelled = event.status.key === "cancelled"
  const isActive = !isPast && !isCancelled
  const isOnline = event.format === "online"
  const isPlaceMissing = !isOnline && !event.place && !event.is_finalized
  const canChangeCheckin = isActive && event.status.checkin !== "closed"
  const missingMembers = members.filter(
    (member) => !event.checkins.some((checkin) => checkin.profile_id === member.profileId),
  )
  const name = <span className="sr-only">: {event.title}</span>

  const getMessage = () =>
    buildEventMessage({
      title: event.title,
      startsAt: event.starts_at,
      format: event.format,
      place: event.place,
      minParticipants: event.min_participants,
      maxParticipants: event.max_participants,
      checkinClosesAt: event.checkin_closes_at,
      status: event.status,
      url: `${window.location.origin}/grupos/eventos/${event.id}`,
    })

  async function copyMessage() {
    try {
      await navigator.clipboard.writeText(getMessage())
      toast.success("Mensagem copiada")
    } catch {
      toast.error("Não foi possível copiar. Use “Abrir no WhatsApp”.")
    }
  }

  return (
    <li className="flex flex-col gap-3 p-4">
      <div>
        <h3 className="font-semibold">{event.title}</h3>
        <p className="text-sm text-muted-foreground">
          {formatEventDate(event.starts_at)}, {event.duration_minutes} min.{" "}
          {isOnline ? "Online" : "Presencial"}. Mínimo {event.min_participants}, máximo {event.max_participants}.
        </p>
        {event.place && <p className="text-sm text-muted-foreground">{formatPlace(event.place)}</p>}
      </div>
      <EventStatusBadge status={event.status} />

      {isActive && isPlaceMissing && (
        <Warning>Defina o local em Editar para liberar o check-in. Sem local até 1 hora antes, o evento é cancelado.</Warning>
      )}
      {isActive && isOnline && event.is_finalized && !event.meeting_url && (
        <Warning>
          O link da reunião ainda não foi criado. Tente gerar de novo ou cole um link em Editar.
        </Warning>
      )}
      {isActive && event.meeting_url && (
        <a href={event.meeting_url} target="_blank" rel="noopener noreferrer" className="self-start break-all text-sm font-semibold text-primary underline">
          {event.meeting_url}
        </a>
      )}

      <details>
        <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">
          Check-ins ({event.checkins.length}){name}
        </summary>
        {event.checkins.length === 0 && (
          <p className="text-sm text-muted-foreground">Nenhum check-in.</p>
        )}
        <ul className="flex flex-col gap-1">
          {event.checkins.map((checkin) => (
            <li key={checkin.profile_id} className="flex items-center justify-between gap-3 text-sm">
              {checkin.name}
              {canChangeCheckin && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={busy}
                  onClick={() => onAction("Check-in retirado", { action: "remove_checkin", profile_id: checkin.profile_id })}
                >
                  Retirar<span className="sr-only"> {checkin.name}</span>
                </Button>
              )}
            </li>
          ))}
        </ul>
        {canChangeCheckin && !isPlaceMissing && missingMembers.length > 0 && (
          <div className="mt-3 flex max-w-sm flex-col gap-1.5">
            <Label htmlFor={`add-checkin-${event.id}`}>Fazer check-in por um membro</Label>
            <Select
              value=""
              disabled={busy || event.status.isFull}
              onValueChange={(profileId) => onAction("Check-in registrado", { action: "add_checkin", profile_id: profileId })}
            >
              <SelectTrigger id={`add-checkin-${event.id}`}><SelectValue placeholder="Escolha o membro" /></SelectTrigger>
              <SelectContent>
                {missingMembers.map((member) => (
                  <SelectItem key={member.profileId} value={member.profileId}>{member.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
      </details>

      <div className="flex flex-wrap gap-2">
        {canChangeCheckin && !isPlaceMissing && event.status.checkin === "not_open" && (
          <Button disabled={busy} onClick={() => onAction("Check-in aberto", { action: "open_checkin" })}>
            Abrir check-in{name}
          </Button>
        )}
        {canChangeCheckin && event.status.checkin === "open" && (
          <Button disabled={busy} onClick={() => onConfirm("close")}>Encerrar check-in{name}</Button>
        )}
        {isActive && isOnline && event.is_finalized && !event.meeting_url && (
          <Button disabled={busy} onClick={() => onAction("Link criado", { action: "retry_meeting" })}>
            Gerar link de novo{name}
          </Button>
        )}
        {isActive && (
          <>
            <Button variant="outline" onClick={() => void copyMessage()}>
              <Copy className="mr-1 h-4 w-4" aria-hidden="true" /> Copiar mensagem{name}
            </Button>
            <Button
              variant="outline"
              onClick={() =>
                window.open(`https://wa.me/?text=${encodeURIComponent(getMessage())}`, "_blank", "noopener,noreferrer")
              }
            >
              <MessageCircle className="mr-1 h-4 w-4" aria-hidden="true" /> Abrir no WhatsApp{name}
            </Button>
            <Button variant="outline" disabled={busy} onClick={onEdit}>Editar{name}</Button>
            <Button variant="outline" disabled={busy} onClick={() => onConfirm("cancel")}>Cancelar evento{name}</Button>
          </>
        )}
        <Button
          variant="outline"
          className="text-destructive"
          disabled={busy}
          onClick={() => onConfirm("delete")}
        >
          Excluir{name}
        </Button>
      </div>
    </li>
  )
}

function Warning({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-lg border border-warning/60 bg-warning-soft p-3 text-sm text-warning">
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}
