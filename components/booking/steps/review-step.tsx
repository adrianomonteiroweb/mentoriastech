"use client"

import { ORIGIN_OPTIONS, type UnifiedBookingState } from "@/lib/types/booking"
import { Pencil, CalendarDays, User, BookOpen, Clock, Megaphone, GraduationCap } from "lucide-react"
import { StepNavigation } from "../step-navigation"

interface ReviewStepIndexes {
  topic: number
  mentor?: number
  datetime: number
  contact: number
}

interface ReviewStepProps {
  state: UnifiedBookingState
  onGoToStep: (step: number) => void
  onSubmit: () => void
  /** Índice de cada etapa no wizard (a etapa de mentor é opcional) */
  stepIndexes?: ReviewStepIndexes
}

const DEFAULT_STEP_INDEXES: ReviewStepIndexes = { topic: 0, datetime: 1, contact: 2 }

function formatDateBR(dateStr: string) {
  if (!dateStr) return ""
  const [y, m, d] = dateStr.split("-")
  return `${d}/${m}/${y}`
}

function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1 text-xs text-primary hover:underline"
    >
      <Pencil className="h-3 w-3" />
      Alterar
    </button>
  )
}

export function ReviewStep({
  state,
  onGoToStep,
  onSubmit,
  stepIndexes = DEFAULT_STEP_INDEXES,
}: ReviewStepProps) {
  const date = state.sessionDate
  const time = state.startTime
  const originLabel = state.isReturningMentee
    ? "Ja fui mentorado"
    : ORIGIN_OPTIONS.find((option) => option.value === state.originCategory)?.label || ""

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-muted-foreground">
        Confira os dados antes de enviar:
      </p>

      <div className="rounded-xl border border-border bg-card overflow-hidden">
        {/* Tema */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <BookOpen className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Tema</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-foreground">{state.topicName}</span>
            <EditButton onClick={() => onGoToStep(stepIndexes.topic)} />
          </div>
        </div>

        {/* Mentor */}
        {state.mentorName && (
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <div className="flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Mentor</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-medium text-foreground">{state.mentorName}</span>
              <EditButton onClick={() => onGoToStep(stepIndexes.mentor ?? stepIndexes.topic)} />
            </div>
          </div>
        )}

        {/* Data */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Data</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-foreground">
              {state.dayName ? `${state.dayName}, ${formatDateBR(date)}` : formatDateBR(date)}
            </span>
            <EditButton onClick={() => onGoToStep(stepIndexes.datetime)} />
          </div>
        </div>

        {/* Horário */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Horário</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-foreground">{time}</span>
            <EditButton onClick={() => onGoToStep(stepIndexes.datetime)} />
          </div>
        </div>

        {/* Contato */}
        <div className="flex items-center justify-between border-b border-border px-4 py-3">
          <div className="flex items-center gap-2">
            <User className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Contato</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-foreground">
              {state.isReturningMentee ? state.email : state.name}
            </span>
            <EditButton onClick={() => onGoToStep(stepIndexes.contact)} />
          </div>
        </div>

        {/* Origem */}
        <div className="flex items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <Megaphone className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs text-muted-foreground">Origem</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-right text-sm text-foreground">
              {originLabel}
              {!state.isReturningMentee && state.originDescription
                ? ` - ${state.originDescription}`
                : ""}
            </span>
            <EditButton onClick={() => onGoToStep(stepIndexes.contact)} />
          </div>
        </div>

        {/* Notes (if any) */}
        {state.notes && (
          <div className="border-t border-border px-4 py-3">
            <span className="text-xs text-muted-foreground">Observações: </span>
            <span className="text-xs text-foreground">{state.notes}</span>
          </div>
        )}
      </div>

      {state.status === "error" && (
        <p className="text-sm text-destructive">{state.errorMsg}</p>
      )}

      <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-600 dark:text-emerald-400">
        <span className="mt-0.5 text-base leading-none">💬</span>
        <p>
          A mentoria será confirmada via WhatsApp. Caso a mensagem não seja respondida, o agendamento será desconsiderado.
        </p>
      </div>

      <StepNavigation
        onBack={() => onGoToStep(stepIndexes.contact)}
        onNext={onSubmit}
        canGoNext={true}
        isFirst={false}
        isLast={true}
        loading={state.status === "loading"}
        submitLabel="Solicitar mentoria"
      />
    </div>
  )
}
