"use client"

import { ArrowLeft, Download } from "lucide-react"
import { useRouter } from "next/navigation"
import { ReadingControls } from "@/components/theme-toggle"
import { StatusIndicator } from "@/components/minhas-mentorias/status-indicator"
import type { BookingStatus } from "@/lib/types/database"

interface SessionDetailHeaderProps {
  bookingId: string
  topicName: string | null
  status: BookingStatus
}

export function SessionDetailHeader({ bookingId, topicName, status }: SessionDetailHeaderProps) {
  const router = useRouter()

  return (
    <header
      data-chrome="hide-on-focus"
      className="site-header sticky top-0 z-40 border-b-2 border-border bg-card"
    >
      <div className="mx-auto flex min-h-16 max-w-2xl flex-wrap items-center gap-2 px-4 py-2">
        <button
          type="button"
          onClick={() => router.back()}
          className="inline-flex items-center justify-center rounded-lg min-h-[44px] min-w-[44px] text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
          aria-label="Voltar para o histórico"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <div className="order-last w-full">
          <h1 className="title-display text-2xl">
            {topicName || "Mentoria"}
          </h1>
        </div>

        <div className="mr-auto">
          <StatusIndicator status={status} size="sm" />
        </div>

        <a
          href={`/api/minhas-mentorias/pdf/${bookingId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border-2 border-input min-h-[44px] px-3 text-sm font-bold hover:bg-muted"
          aria-label="Baixar PDF desta sessão"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">PDF</span>
        </a>
        <ReadingControls />
      </div>
    </header>
  )
}
