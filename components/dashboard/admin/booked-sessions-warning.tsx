"use client"

import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"

export type BookedSession = {
  id: string
  name: string
  mentor_name: string
  session_date: string
  start_time: string | null
}

/** "YYYY-MM-DD" por extenso, sem trocar o dia por causa do fuso. */
export const formatAgendaDate = (date: string) =>
  format(new Date(`${date}T12:00:00`), "EEE, dd/MM/yyyy", { locale: ptBR })

/** Mentorias já marcadas nas datas que vão ser bloqueadas. */
export function BookedSessionsWarning({
  sessions,
  showMentor = false,
  confirmLabel,
  error,
  submitting,
  onBack,
  onConfirm,
}: {
  sessions: BookedSession[]
  showMentor?: boolean
  confirmLabel: string
  error: string
  submitting: boolean
  onBack: () => void
  onConfirm: () => void
}) {
  return (
    <div className="flex flex-col gap-4 pt-2">
      <Alert>
        <AlertTitle>
          {sessions.length === 1
            ? "Já há 1 mentoria marcada"
            : `Já há ${sessions.length} mentorias marcadas`}
        </AlertTitle>
        <AlertDescription>
          Elas serão mantidas. O bloqueio só impede novas solicitações. Para remarcar ou cancelar,
          use Agendamentos.
        </AlertDescription>
      </Alert>
      <ul className="flex max-h-48 flex-col gap-1.5 overflow-y-auto">
        {sessions.map((session) => (
          <li key={session.id} className="rounded-md border border-border px-3 py-2 text-sm">
            <span className="font-medium">{session.name}</span>
            <span className="block text-muted-foreground">
              {formatAgendaDate(session.session_date)}
              {session.start_time && ` às ${session.start_time}`}
              {showMentor && ` com ${session.mentor_name}`}
            </span>
          </li>
        ))}
      </ul>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" disabled={submitting} onClick={onBack}>
          Voltar
        </Button>
        <Button disabled={submitting} onClick={onConfirm}>
          {submitting ? "Salvando..." : confirmLabel}
        </Button>
      </div>
    </div>
  )
}
