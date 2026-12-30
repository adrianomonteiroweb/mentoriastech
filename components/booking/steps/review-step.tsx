"use client"

import { getStageLabel } from "@/lib/booking/topic-catalog"
import type { TopicExtra } from "@/lib/booking/topic-extras"
import type { UnifiedBookingState } from "@/lib/types/booking"
import { StepHeading } from "../step-heading"
import { StepNavigation } from "../step-navigation"

interface ReviewStepIndexes {
  topic: number
  mentor?: number
  stage?: number
  datetime: number
  contact: number
  materials?: number
  extras?: number
}

interface ReviewStepProps {
  state: UnifiedBookingState
  /** Currículo e links enviados, ex.: "curriculo.pdf, LinkedIn". Vazio quando a etapa Materiais não existe. */
  materialsLabel: string
  /** Campos extras do tema (para exibir as respostas no resumo). */
  topicExtras?: TopicExtra[]
  onGoToStep: (step: number) => void
  onSubmit: () => void
  /** Índice de cada etapa no wizard (a etapa de mentor é opcional) */
  stepIndexes: ReviewStepIndexes
}

function formatDateBR(dateStr: string) {
  return dateStr.split("-").reverse().join("/")
}

export function ReviewStep({
  state,
  materialsLabel,
  topicExtras,
  onGoToStep,
  onSubmit,
  stepIndexes,
}: ReviewStepProps) {
  const date = formatDateBR(state.sessionDate)

  // Respostas dos campos extras do tema
  const extraRows =
    topicExtras?.flatMap((extra) => {
      const value = state.topicContext?.[extra.id]
      if (!value) return []
      return [{
        label: extra.label,
        value: extra.type === "file" ? "Arquivo enviado" : value,
        step: stepIndexes.extras ?? stepIndexes.contact,
      }]
    }) ?? []

  const rows: { label: string; value: string | null; detail?: string; step: number }[] = [
    { label: "Tema", value: state.topicName, step: stepIndexes.topic },
    { label: "Mentor", value: state.mentorName, step: stepIndexes.mentor ?? stepIndexes.topic },
    {
      label: "Seu momento",
      value: getStageLabel(state.menteeStage),
      detail: state.menteeGoal.trim(),
      step: stepIndexes.stage ?? stepIndexes.topic,
    },
    {
      label: "Data e horário",
      value: `${state.dayName ? `${state.dayName}, ` : ""}${date} às ${state.startTime}`,
      step: stepIndexes.datetime,
    },
    {
      label: "Contato",
      value: state.isReturningMentee ? state.email : state.name,
      detail: state.isReturningMentee ? "" : state.email,
      step: stepIndexes.contact,
    },
    ...(stepIndexes.materials !== undefined
      ? [{ label: "Materiais", value: materialsLabel, step: stepIndexes.materials }]
      : []),
    ...extraRows,
    { label: "Observações", value: state.notes, step: stepIndexes.contact },
  ].filter((row) => row.value)

  return (
    <div className="flex flex-col gap-5">
      <StepHeading title="Tudo certo?" description="Confira os dados antes de enviar." />

      <dl className="divide-y divide-border">
        {rows.map((row) => (
          <div key={`${row.step}-${row.label}`} className="flex items-start justify-between gap-3 py-3">
            <div className="min-w-0">
              <dt className="text-xs text-muted-foreground">{row.label}</dt>
              <dd className="break-words font-medium text-foreground">{row.value}</dd>
              {row.detail && (
                <dd className="break-words text-sm text-muted-foreground">{row.detail}</dd>
              )}
            </div>
            <dd>
              <button
                type="button"
                onClick={() => onGoToStep(row.step)}
                aria-label={`Alterar ${row.label.toLowerCase()}`}
                className="min-h-11 rounded-lg px-2 font-bold text-primary underline decoration-2 underline-offset-4"
              >
                Alterar
              </button>
            </dd>
          </div>
        ))}
      </dl>

      <p className="text-sm leading-relaxed text-muted-foreground">
        O mentor confirma pelo WhatsApp. Sem resposta à mensagem, o agendamento é
        desconsiderado.
      </p>

      {state.status === "error" && (
        <p role="alert" className="text-sm font-medium text-destructive">
          {state.errorMsg}
        </p>
      )}

      <StepNavigation
        onBack={() =>
          onGoToStep(
            stepIndexes.extras ?? stepIndexes.materials ?? stepIndexes.contact,
          )
        }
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
