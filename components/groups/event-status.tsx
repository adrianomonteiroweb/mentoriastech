import { CalendarCheck2, CalendarX2, CheckCircle2, CircleDashed } from "lucide-react"
import type { EventStatus, EventStatusKey } from "@/lib/groups/event-status"
import { cn } from "@/lib/utils"

const STYLES: Record<EventStatusKey, { icon: typeof CheckCircle2; className: string }> = {
  pending: { icon: CircleDashed, className: "border-warning/60 bg-warning-soft text-warning" },
  confirmed: { icon: CheckCircle2, className: "border-success/60 bg-success-soft text-success" },
  cancelled: { icon: CalendarX2, className: "border-destructive/60 bg-card text-destructive" },
  done: { icon: CalendarCheck2, className: "border-input bg-muted text-foreground" },
}

type StatusView = Pick<EventStatus, "key" | "label" | "detail">

/** Situação do evento, sempre com ícone, texto e o detalhe. */
export function EventStatusBadge({ status }: { status: StatusView }) {
  const { icon: Icon, className } = STYLES[status.key]
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base">
      <span
        className={cn("inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-bold", className)}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        {status.label}
      </span>
      {status.detail && <span className="text-muted-foreground">{status.detail}</span>}
    </p>
  )
}
