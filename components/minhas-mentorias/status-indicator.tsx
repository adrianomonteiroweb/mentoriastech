import {
  CheckCircle2,
  Clock,
  XCircle,
  CalendarCheck,
  CreditCard,
  Hourglass,
  CircleDot,
} from "lucide-react"
import { cn } from "@/lib/utils"
import type { BookingStatus } from "@/lib/types/database"

const STATUS_CONFIG: Record<
  BookingStatus,
  { label: string; icon: React.ElementType; className: string }
> = {
  pending: {
    label: "Pendente",
    icon: Hourglass,
    className: "text-warning bg-warning-soft border-warning/60",
  },
  confirmed: {
    label: "Confirmado",
    icon: CheckCircle2,
    className: "text-primary bg-primary/10 border-primary/60",
  },
  payment_pending: {
    label: "Aguardando Pgto",
    icon: CreditCard,
    className: "text-brand bg-brand-soft border-brand/60",
  },
  paid: {
    label: "Pago",
    icon: CreditCard,
    className: "text-success bg-success-soft border-success/60",
  },
  scheduled: {
    label: "Agendado",
    icon: CalendarCheck,
    className: "text-primary bg-primary/10 border-primary/30",
  },
  completed: {
    label: "Concluído",
    icon: CircleDot,
    className: "text-success bg-success-soft border-success/60",
  },
  cancelled: {
    label: "Cancelado",
    icon: XCircle,
    className: "text-destructive bg-destructive/10 border-destructive/60",
  },
}

interface StatusIndicatorProps {
  status: BookingStatus
  size?: "sm" | "md"
}

export function StatusIndicator({ status, size = "sm" }: StatusIndicatorProps) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending
  const Icon = config.icon

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 font-medium",
        size === "sm" ? "py-0.5 text-xs" : "py-1 text-sm",
        config.className,
      )}
      aria-label={`Status: ${config.label}`}
    >
      <Icon className={cn("shrink-0", size === "sm" ? "h-4 w-4" : "h-4 w-4")} aria-hidden="true" />
      {config.label}
    </span>
  )
}

export function getStatusLabel(status: BookingStatus): string {
  return STATUS_CONFIG[status]?.label ?? status
}
