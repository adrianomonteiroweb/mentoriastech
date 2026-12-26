"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Home, User, Users } from "lucide-react"
import { cn } from "@/lib/utils"

const NAV_ITEMS = [
  {
    href: "/minhas-mentorias/historico",
    label: "Início",
    icon: Home,
    matchPrefix: "/minhas-mentorias/historico",
    extraPaths: [] as string[],
  },
  {
    href: "/minhas-mentorias/grupos",
    label: "Grupos",
    icon: Users,
    matchPrefix: "/minhas-mentorias/grupos",
    extraPaths: [] as string[],
  },
  {
    href: "/minhas-mentorias/dados",
    label: "Dados",
    icon: User,
    matchPrefix: "/minhas-mentorias/dados",
    extraPaths: [] as string[],
  },
  // Ferramentas temporariamente indisponíveis (ver também redirects em next.config.mjs):
  // {
  //   href: "/minhas-mentorias/ferramentas",
  //   label: "Ferramentas",
  //   icon: Wrench,
  //   matchPrefix: "/minhas-mentorias/ferramentas",
  //   extraPaths: [
  //     "/minhas-mentorias/trilha",
  //     "/minhas-mentorias/curriculo",
  //     "/minhas-mentorias/linkedin",
  //     "/minhas-mentorias/oportunidades",
  //     "/minhas-mentorias/plano-de-estudos",
  //     "/minhas-mentorias/receber-vagas",
  //   ],
  // },
]

export function BottomNav() {
  const pathname = usePathname()

  return (
    <nav
      aria-label="Navegação principal"
      data-chrome="hide-on-focus"
      className="bottom-dock fixed bottom-0 left-0 right-0 z-50 border-t-2 border-border bg-card md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="flex min-h-16 items-stretch">
        {NAV_ITEMS.map((item) => {
          const isActive =
          pathname.startsWith(item.matchPrefix) ||
          item.extraPaths.some((p) => pathname.startsWith(p))
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "flex flex-1 flex-col items-center justify-center gap-1 min-h-[48px] min-w-[48px] transition-colors",
                isActive
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <item.icon className="h-5 w-5" aria-hidden="true" />
              <span className={cn("text-xs", isActive ? "font-bold underline decoration-brand decoration-[3px] underline-offset-4" : "font-medium")}>
                {item.label}
              </span>
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
