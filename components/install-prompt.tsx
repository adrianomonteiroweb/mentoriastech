"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { Download, X } from "lucide-react"
import { cn } from "@/lib/utils"

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null)
  const [visible, setVisible] = useState(false)
  const isHome = usePathname() === "/"
  const [pastFirstScreen, setPastFirstScreen] = useState(false)

  // Na home, o convite não pode cobrir as ações da abertura.
  useEffect(() => {
    if (!isHome || !visible || pastFirstScreen) return
    const check = () => {
      if (window.scrollY > window.innerHeight) setPastFirstScreen(true)
    }
    check()
    window.addEventListener("scroll", check, { passive: true })
    return () => window.removeEventListener("scroll", check)
  }, [isHome, visible, pastFirstScreen])

  useEffect(() => {
    if (typeof window === "undefined") return
    if (sessionStorage.getItem("pwa-prompt-dismissed") === "1") return

    function handler(e: Event) {
      e.preventDefault()
      setDeferredPrompt(e as BeforeInstallPromptEvent)
      setVisible(true)
    }

    window.addEventListener("beforeinstallprompt", handler)
    return () => window.removeEventListener("beforeinstallprompt", handler)
  }, [])

  async function handleInstall() {
    if (!deferredPrompt) return
    await deferredPrompt.prompt()
    const choice = await deferredPrompt.userChoice
    if (choice.outcome === "accepted") {
      setVisible(false)
    }
    setDeferredPrompt(null)
  }

  function handleDismiss() {
    setVisible(false)
    sessionStorage.setItem("pwa-prompt-dismissed", "1")
  }

  if (!visible || (isHome && !pastFirstScreen)) return null

  return (
    <div data-chrome="hide-on-focus" className={cn(
        "fixed bottom-4 left-4 right-4 z-50 mx-auto max-w-md rounded-xl border-2 border-input bg-card p-4 shadow-lg animate-in slide-in-from-bottom-4 duration-300 safe-bottom",
        // Acima da barra inferior da home.
        isHome && "max-lg:bottom-[calc(env(safe-area-inset-bottom)+6rem)]",
      )}>
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Download className="h-5 w-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-foreground">Instalar app</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Acesse suas mentorias direto da tela inicial.
          </p>
          <div className="mt-3 flex gap-2">
            <button
              onClick={handleInstall}
              className="min-h-11 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground transition-opacity hover:opacity-90"
            >
              Instalar
            </button>
            <button
              onClick={handleDismiss}
              className="min-h-11 rounded-xl px-3 py-2 text-sm font-bold text-foreground hover:text-foreground"
            >
              Agora não
            </button>
          </div>
        </div>
        <button
          onClick={handleDismiss}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground"
          aria-label="Fechar"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  )
}
