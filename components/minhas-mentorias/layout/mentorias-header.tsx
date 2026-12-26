"use client"

import Link from "next/link"
import { Home, LogOut, User, Users } from "lucide-react"
import { usePathname, useRouter } from "next/navigation"
import { ReadingControls } from "@/components/theme-toggle"
import { cn } from "@/lib/utils"

const DESKTOP_NAV = [
  {
    href: "/minhas-mentorias/historico",
    label: "Início",
    icon: Home,
    matchPrefixes: ["/minhas-mentorias/historico"],
  },
  {
    href: "/minhas-mentorias/grupos",
    label: "Grupos",
    icon: Users,
    matchPrefixes: ["/minhas-mentorias/grupos"],
  },
  {
    href: "/minhas-mentorias/dados",
    label: "Dados",
    icon: User,
    matchPrefixes: ["/minhas-mentorias/dados"],
  },
  // Ferramentas temporariamente indisponíveis (ver também redirects em next.config.mjs):
  // {
  //   href: "/minhas-mentorias/ferramentas",
  //   label: "Ferramentas",
  //   icon: Wrench,
  //   matchPrefixes: [
  //     "/minhas-mentorias/ferramentas",
  //     "/minhas-mentorias/curriculo",
  //     "/minhas-mentorias/linkedin",
  //     "/minhas-mentorias/oportunidades",
  //     "/minhas-mentorias/plano-de-estudos",
  //     "/minhas-mentorias/receber-vagas",
  //   ],
  // },
]

interface MentoriasHeaderProps {
  email: string
  title?: string
}

export function MentoriasHeader({ email, title = "Minhas Mentorias" }: MentoriasHeaderProps) {
  const router = useRouter()
  const pathname = usePathname()

  async function handleLogout() {
    await fetch("/api/minhas-mentorias/logout", { method: "POST" })
    router.push("/minhas-mentorias")
    router.refresh()
  }

  return (
    <header
      data-chrome="hide-on-focus"
      className="site-header sticky top-0 z-40 border-b-2 border-border bg-card"
    >
      <div className="mx-auto max-w-2xl px-4">
        <div className="flex min-h-16 flex-wrap items-center justify-between gap-2 py-2">
          <div className="flex min-w-0 flex-1 flex-col">
            <h1 className="title-display text-2xl">{title}</h1>
            <p className="break-all text-sm leading-tight text-muted-foreground">{email}</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
          <ReadingControls />
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 rounded-xl border-2 border-input px-3 min-h-[44px] text-sm font-bold hover:bg-muted"
            aria-label="Sair da conta"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Sair</span>
          </button>
          </div>
        </div>

        <nav
          aria-label="Navegação principal"
          className="hidden md:flex gap-1 -mx-1"
        >
          {DESKTOP_NAV.map((item) => {
            const isActive = item.matchPrefixes.some((p) => pathname.startsWith(p))
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-2 text-base font-semibold rounded-t-md border-b-4 transition-colors",
                  isActive
                    ? "border-brand font-bold text-foreground"
                    : "border-transparent text-muted-foreground hover:text-foreground hover:border-border",
                )}
              >
                <item.icon className="h-4 w-4" aria-hidden="true" />
                {item.label}
              </Link>
            )
          })}
        </nav>
      </div>
    </header>
  )
}
