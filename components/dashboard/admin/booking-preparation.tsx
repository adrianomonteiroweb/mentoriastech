"use client"

import { ExternalLink } from "lucide-react"
import { Button } from "@/components/ui/button"
import { MenteeResumes } from "@/components/dashboard/admin/mentee-resumes"
import { getStageLabel } from "@/lib/booking/topic-catalog"
import { parseTopicExtras } from "@/lib/booking/topic-extras"
import { portfolioLinkSchema } from "@/lib/utils/links"
import { cn } from "@/lib/utils"
import type { BookingWithRelations } from "@/lib/types/database"

/**
 * O que o mentor precisa ler antes da conversa: respostas da triagem, links e
 * currículos. Sem link próprio na mentoria, usa o do perfil do mentorado.
 */
export function BookingPreparation({
  booking,
  embedded = false,
}: {
  booking: BookingWithRelations
  /** Dentro de uma seção que já tem título e moldura */
  embedded?: boolean
}) {
  const profile = booking.profiles
  const stage = getStageLabel(booking.mentee_stage)
  const links = [
    { label: "LinkedIn", href: booking.linkedin_url || profile?.linkedin_url },
    { label: "GitHub", href: booking.github_url || profile?.github_url },
    { label: "Portfólio", href: booking.portfolio_url || profile?.portfolio_url },
  ].filter((link) => link.href)

  const extras = parseTopicExtras(booking.mentoring_topics?.extras)
  const topicAnswers = Object.entries(booking.topic_context ?? {}).map(([id, value]) => {
    const extra = extras.find((item) => item.id === id)
    const isLink = extra?.type === "link" || extra?.type === "file"
    return {
      id,
      // Campo removido do tema depois da solicitação: a resposta continua visível.
      label: extra?.label ?? "Outra resposta",
      value,
      isFile: extra?.type === "file",
      // Só http(s): o endereço foi digitado por quem solicitou.
      href: isLink ? portfolioLinkSchema.safeParse(value).data : null,
    }
  })

  return (
    <section
      aria-label="Preparação"
      className={cn("grid gap-3 text-sm", !embedded && "rounded-lg border bg-muted/30 p-3")}
    >
      {!embedded && <h3 className="font-semibold">Preparação</h3>}

      {stage && (
        <div className="grid gap-1">
          <span className="text-xs text-muted-foreground">Momento atual</span>
          <p>{stage}</p>
        </div>
      )}
      {booking.mentee_goal && (
        <div className="grid gap-1">
          <span className="text-xs text-muted-foreground">Quer sair sabendo ou decidindo</span>
          <p className="break-words">{booking.mentee_goal}</p>
        </div>
      )}

      {topicAnswers.map((answer) => (
        <div key={answer.id} className="grid gap-1">
          <span className="text-xs text-muted-foreground">{answer.label}</span>
          {answer.href ? (
            <a
              href={answer.href}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all font-medium text-primary underline underline-offset-4"
            >
              {answer.isFile ? "Abrir arquivo" : answer.value}
            </a>
          ) : (
            <p className="whitespace-pre-line break-words">{answer.value}</p>
          )}
        </div>
      ))}

      {links.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {links.map((link) => (
            <Button key={link.label} variant="outline" size="sm" asChild>
              <a href={link.href!} target="_blank" rel="noopener noreferrer">
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
                {link.label}
              </a>
            </Button>
          ))}
        </div>
      )}

      {booking.mentee_id && (
        <div className="grid gap-2">
          <MenteeResumes
            key={booking.id}
            menteeId={booking.mentee_id}
            defaultResumeUrl={
              profile?.resume_url ? `/api/admin/mentees/${booking.mentee_id}/resume` : null
            }
            bookingResumeId={booking.resume_id}
            emptyMessage="Nenhum currículo enviado."
          />
        </div>
      )}
    </section>
  )
}
