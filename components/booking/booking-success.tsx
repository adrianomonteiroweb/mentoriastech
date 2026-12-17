"use client"

import { useEffect, useRef } from "react"
import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { EloMascot } from "@/components/elo-mascot"
import { MaterialsForm } from "./materials-form"

interface BookingSuccessProps {
  email?: string
  /** Resumo da mentoria, ex.: "Desenvolvimento com IA, 10/04 às 20:00" */
  summary?: string
  /** Autoriza o envio de materiais da mentoria recém-solicitada */
  materialsToken?: string
  onReset: () => void
}

export function BookingSuccess({ email, summary, materialsToken, onReset }: BookingSuccessProps) {
  const headingRef = useRef<HTMLHeadingElement>(null)
  const minhasMentoriasHref = email
    ? `/minhas-mentorias?email=${encodeURIComponent(email)}`
    : "/minhas-mentorias"

  // O botão de envio sumiu: leva foco e tela ao resultado.
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true })
    headingRef.current?.scrollIntoView?.({ block: "center" })
  }, [])

  return (
    <div className="flex flex-col gap-8 duration-500 animate-in fade-in">
      <div className="flex flex-col items-center gap-3 text-center">
        <EloMascot pose="comemorando" height={150} />
        <h3
          ref={headingRef}
          tabIndex={-1}
          className="text-xl font-semibold text-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
        >
          Solicitação enviada!
        </h3>
        {summary && <p className="font-medium text-foreground">{summary}</p>}
        <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
          O mentor vai entrar em contato pelo WhatsApp para confirmar o agendamento. Responda à
          mensagem para manter o seu horário.
        </p>
      </div>

      {materialsToken && <MaterialsForm token={materialsToken} />}

      <nav aria-label="Próximos passos" className="flex flex-col divide-y divide-border">
        <Link href={minhasMentoriasHref} className="flex min-h-14 items-center gap-3 py-3">
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-foreground">Acessar Minhas Mentorias</span>
            <span className="text-sm text-muted-foreground">
              {materialsToken ? "Prefere enviar depois? " : "Envie seus materiais por lá. "}
              No primeiro acesso, crie sua senha com este e-mail.
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Link>
        <Link href="/content" className="flex min-h-14 items-center gap-3 py-3">
          <EloMascot pose="lendo" height={56} />
          <span className="min-w-0 flex-1">
            <span className="block font-medium text-foreground">Conteúdos</span>
            <span className="text-sm text-muted-foreground">
              Artigos, vídeos e PDFs para estudar enquanto isso.
            </span>
          </span>
          <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </Link>
      </nav>

      <button
        type="button"
        onClick={onReset}
        className="min-h-11 self-center rounded-lg px-3 text-sm font-medium text-primary hover:underline"
      >
        Solicitar nova mentoria
      </button>
    </div>
  )
}
