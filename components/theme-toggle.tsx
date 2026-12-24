"use client"

import { Moon, Sun } from "lucide-react"
import { useReadingPrefs } from "@/components/reading-prefs"
import { cn } from "@/lib/utils"

/** Ajustes de leitura (Aa) e troca rápida de tema. Usado em todos os cabeçalhos. */
export function ReadingControls({ className }: { className?: string }) {
  const { activeTheme, setTheme, openPanel } = useReadingPrefs()
  const isLight = activeTheme === "claro"
  const label = isLight ? "Mudar para o tema escuro" : "Mudar para o tema claro"
  const Icon = isLight ? Moon : Sun

  return (
    <div className={cn("flex shrink-0 items-center gap-1.5", className)}>
      <button
        type="button"
        onClick={openPanel}
        aria-label="Ajustes de leitura"
        title="Ajustes de leitura"
        aria-haspopup="dialog"
        className="icon-btn text-[clamp(1rem,1.1rem,24px)] font-bold"
      >
        <span aria-hidden="true">Aa</span>
      </button>
      {/* No celular, o tema fica dentro do painel Aa. */}
      <button
        type="button"
        onClick={() => setTheme(isLight ? "escuro" : "claro")}
        aria-label={label}
        title={label}
        className="icon-btn max-sm:hidden"
      >
        <Icon className="h-5 w-5" aria-hidden="true" />
      </button>
    </div>
  )
}
