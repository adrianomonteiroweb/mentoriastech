"use client"

import Link from "next/link"
import { EloMascot } from "@/components/elo-mascot"
import { Button } from "@/components/ui/button"

interface BookingSavedProps {
  /** O que falta para enviar, ex.: ["currículo", "LinkedIn"] */
  missing: string[]
  holdLabel?: string
  onContinue: () => void
}

/** Rascunho salvo: a solicitação ainda não foi enviada ao mentor. */
export function BookingSaved({ missing, holdLabel, onContinue }: BookingSavedProps) {
  return (
    <div role="status" className="flex flex-col items-center gap-4 text-center">
      <EloMascot pose="prancheta" height={130} />
      <h3 className="text-xl font-semibold text-foreground">Rascunho salvo</h3>
      <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">
        O mentor ainda não recebeu sua solicitação.{" "}
        {missing.length > 0
          ? `Falta enviar: ${missing.join(" e ")}.`
          : "Falta só confirmar o envio."}
      </p>
      {holdLabel && (
        <p className="text-base font-bold text-foreground">Horário reservado até {holdLabel}</p>
      )}
      <Button
        type="button"
        onClick={onContinue}
        className="min-h-12 w-full rounded-xl text-base font-semibold sm:w-auto sm:px-8"
      >
        Continuar agora
      </Button>
      <p className="max-w-sm text-sm text-muted-foreground">
        Para terminar em outro aparelho, entre em{" "}
        <Link href="/minhas-mentorias" className="font-bold text-primary underline decoration-2 underline-offset-4">
          Minhas Mentorias
        </Link>
        . No primeiro acesso, crie sua senha com o mesmo e-mail.
      </p>
    </div>
  )
}
