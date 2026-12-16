"use client"

import { CheckCircle2, BookOpen, Briefcase, FileText } from "lucide-react"
import Link from "next/link"
import { MaterialsForm } from "./materials-form"

interface BookingSuccessProps {
  email?: string
  bookingType?: string
  /** Autoriza o envio de materiais da mentoria recém-solicitada */
  materialsToken?: string
  onReset: () => void
}

export function BookingSuccess({ email, materialsToken, onReset }: BookingSuccessProps) {
  const minhasMentoriasHref = email
    ? `/minhas-mentorias?email=${encodeURIComponent(email)}`
    : "/minhas-mentorias"

  return (
    <div className="flex flex-col items-center gap-4 rounded-xl border border-primary/30 bg-card p-8 text-center animate-in fade-in zoom-in-95 duration-500">
      <div className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/10">
        <CheckCircle2 className="h-7 w-7 text-primary" />
      </div>
      <h3 className="text-lg font-semibold text-foreground">
        Solicitação enviada!
      </h3>
      <p className="text-sm text-muted-foreground max-w-sm">
        Obrigado pelo interesse na mentoria! Entrarei em contato via WhatsApp
        para confirmar o agendamento.{" "}
        <span className="font-medium text-foreground">
          Caso a mensagem não seja respondida, a mentoria será desconsiderada.
        </span>
      </p>

      {materialsToken && (
        <MaterialsForm token={materialsToken} />
      )}

      <div className="w-full flex flex-col gap-2 mt-2">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {materialsToken ? "Prefere enviar depois?" : "Envie seus materiais até 24h antes"}
        </p>
        <Link
          href={minhasMentoriasHref}
          className="flex items-center gap-3 rounded-lg border border-primary/40 bg-primary/10 px-4 py-3 text-sm text-primary transition-all hover:bg-primary/20"
        >
          <FileText className="h-4 w-4 text-primary" />
          <div className="flex flex-col text-left">
            <span className="font-medium text-foreground">Acessar Minhas Mentorias</span>
            <span className="text-xs text-muted-foreground">Primeiro acesso? Crie sua senha com este e-mail</span>
          </div>
        </Link>
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          Enquanto isso, explore
        </p>
        <Link
          href="/content"
          className="flex items-center gap-3 rounded-lg border border-border bg-secondary px-4 py-3 text-sm text-secondary-foreground transition-all hover:border-primary/30 hover:bg-primary/5"
        >
          <BookOpen className="h-4 w-4 text-primary" />
          <div className="flex flex-col text-left">
            <span className="font-medium text-foreground">Conteúdos</span>
            <span className="text-xs text-muted-foreground">Artigos, vídeos e PDFs sobre programação</span>
          </div>
        </Link>
        <Link
          href="/jobs"
          className="flex items-center gap-3 rounded-lg border border-border bg-secondary px-4 py-3 text-sm text-secondary-foreground transition-all hover:border-primary/30 hover:bg-primary/5"
        >
          <Briefcase className="h-4 w-4 text-primary" />
          <div className="flex flex-col text-left">
            <span className="font-medium text-foreground">Vagas</span>
            <span className="text-xs text-muted-foreground">Oportunidades compartilhadas pela comunidade</span>
          </div>
        </Link>
      </div>

      <button
        onClick={onReset}
        className="mt-1 text-sm font-medium text-primary hover:underline"
      >
        Solicitar nova mentoria
      </button>
    </div>
  )
}
