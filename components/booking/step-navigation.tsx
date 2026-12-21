"use client"

import { Button } from "@/components/ui/button"
import { ArrowLeft, ArrowRight, Send, Loader2 } from "lucide-react"

interface StepNavigationProps {
  onBack: () => void
  onNext: () => void
  canGoNext: boolean
  isFirst: boolean
  isLast: boolean
  loading?: boolean
  submitLabel?: string
  nextLabel?: string
  loadingLabel?: string
}

export function StepNavigation({
  onBack,
  onNext,
  canGoNext,
  isFirst,
  isLast,
  loading = false,
  submitLabel = "Confirmar",
  nextLabel,
  loadingLabel = "Enviando...",
}: StepNavigationProps) {
  return (
    <div className="flex items-center gap-3 pt-2">
      {!isFirst && (
        <Button
          type="button"
          variant="ghost"
          onClick={onBack}
          disabled={loading}
          className="min-h-12 gap-1.5 px-3"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Voltar
        </Button>
      )}

      <Button
        type="button"
        onClick={onNext}
        disabled={!canGoNext || loading}
        className="min-h-12 flex-1 gap-1.5 rounded-xl text-base font-semibold sm:ml-auto sm:flex-none sm:px-8"
      >
        {loading ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : isLast ? (
          <Send className="h-4 w-4" aria-hidden="true" />
        ) : (
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        )}
        {loading ? loadingLabel : isLast ? submitLabel : (nextLabel || "Próximo")}
      </Button>
    </div>
  )
}
