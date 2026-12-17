import { Download, ExternalLink } from "lucide-react"
import { getStageLabel } from "@/lib/booking/topic-catalog"
import type { MenteeBookingItem } from "@/lib/db/mentee-bookings"

const LINK_CLASS =
  "inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium text-foreground transition-colors hover:border-primary/50"

/** Respostas e materiais que o mentorado enviou para esta mentoria. */
export function BookingMaterials({ booking }: { booking: MenteeBookingItem }) {
  const stage = getStageLabel(booking.menteeStage)
  const links = [
    { label: "LinkedIn", href: booking.linkedinUrl },
    { label: "GitHub", href: booking.githubUrl },
    { label: "Portfólio", href: booking.portfolioUrl },
  ].filter((link) => link.href)

  if (!stage && !booking.menteeGoal && links.length === 0 && !booking.resumeId) return null

  return (
    <section aria-labelledby="materiais-enviados" className="flex flex-col gap-3">
      <h4
        id="materiais-enviados"
        className="text-sm font-semibold uppercase tracking-wider text-primary"
      >
        O que você enviou
      </h4>
      {(stage || booking.menteeGoal) && (
        <dl className="flex flex-col gap-2 text-base">
          {stage && (
            <div>
              <dt className="text-sm text-muted-foreground">Seu momento</dt>
              <dd className="text-foreground">{stage}</dd>
            </div>
          )}
          {booking.menteeGoal && (
            <div>
              <dt className="text-sm text-muted-foreground">Seu objetivo</dt>
              <dd className="break-words text-foreground">{booking.menteeGoal}</dd>
            </div>
          )}
        </dl>
      )}
      {(links.length > 0 || booking.resumeId) && (
        <div className="flex flex-wrap gap-2">
          {booking.resumeId && (
            <a
              href={`/api/minhas-mentorias/resume/download?id=${booking.resumeId}`}
              target="_blank"
              rel="noopener noreferrer"
              className={LINK_CLASS}
            >
              <Download className="h-4 w-4 text-primary" aria-hidden="true" />
              Currículo
            </a>
          )}
          {links.map((link) => (
            <a
              key={link.label}
              href={link.href!}
              target="_blank"
              rel="noopener noreferrer"
              className={LINK_CLASS}
            >
              <ExternalLink className="h-4 w-4 text-primary" aria-hidden="true" />
              {link.label}
            </a>
          ))}
        </div>
      )}
    </section>
  )
}
