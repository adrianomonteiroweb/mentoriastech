"use client"

import { MessageCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { buildSupportWhatsAppUrl } from "@/lib/whatsapp"
import { cn } from "@/lib/utils"

/**
 * Botão de contato no WhatsApp do suporte, exibido como fallback quando algo
 * falha (ex.: não foi possível gerar o PIX). Mensagem opcional pré-preenchida.
 */
export function WhatsAppFallback({
  message,
  label = "Falar no WhatsApp",
  className,
}: {
  message?: string
  label?: string
  className?: string
}) {
  return (
    <Button
      asChild
      variant="outline"
      className={cn(
        "min-h-11 w-fit border-success text-success hover:bg-success-soft hover:text-success",
        className,
      )}
    >
      <a href={buildSupportWhatsAppUrl(message)} target="_blank" rel="noopener noreferrer">
        <MessageCircle className="h-4 w-4" />
        {label}
      </a>
    </Button>
  )
}
