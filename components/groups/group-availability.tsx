import { LockKeyhole, LockKeyholeOpen } from "lucide-react"
import type { GroupAvailability } from "@/lib/groups/status"
import { cn } from "@/lib/utils"

/** Aberto ou fechado, sempre com ícone, texto e o motivo ou as vagas. */
export function GroupAvailabilityBadge({ availability }: { availability: GroupAvailability }) {
  const { isOpen, label, detail } = availability
  const Icon = isOpen ? LockKeyholeOpen : LockKeyhole
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base">
      <span
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-bold",
          isOpen
            ? "border-success/60 bg-success-soft text-success"
            : "border-input bg-muted text-foreground",
        )}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        {label}
      </span>
      <span className="text-muted-foreground">{detail}</span>
    </p>
  )
}
