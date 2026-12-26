import { JOBSTECH_URL } from "@/lib/products"
import type { UserRole } from "@/lib/types/database"

/**
 * Controle de acesso da área /admin, compartilhada entre admin e mentores.
 *
 * - admin: acesso total.
 * - mentor: apenas as seções abaixo marcadas com "mentor", sempre vendo só os
 *   próprios dados (o escopo por mentor_id é aplicado nas API routes).
 *
 * As páginas exclusivas do admin ficam no route group
 * `app/(dashboard)/admin/(admin-only)`, cujo layout exige role admin.
 * O teste `__tests__/admin-route-groups.test.ts` garante que toda página fora
 * desse grupo esteja liberada para mentor aqui.
 */

export type AdminAreaRole = Extract<UserRole, "admin" | "mentor">

export type AdminNavIcon =
  | "overview"
  | "calendar"
  | "clock"
  | "tags"
  | "credit-card"
  | "bookings"
  | "content"
  | "route"
  | "enrollments"
  | "jobs"
  | "radar"
  | "bell"
  | "sprints"
  | "tips"
  | "ads"
  | "tracking"
  | "mentees"
  | "mentors"
  | "groups"
  | "opportunities"
  | "selection"
  | "profile"
  | "settings"

export interface AdminNavItem {
  label: string
  href: string
  icon: AdminNavIcon
  roles: readonly AdminAreaRole[]
  /** Rótulo alternativo exibido para mentores. */
  mentorLabel?: string
}

const BOTH = ["admin", "mentor"] as const
const ADMIN = ["admin"] as const

export const ADMIN_NAV: readonly AdminNavItem[] = [
  { label: "Visao Geral", href: "/admin", icon: "overview", roles: BOTH },
  { label: "Agenda", href: "/admin/schedule", icon: "calendar", roles: BOTH },
  { label: "Horarios", href: "/admin/slots", icon: "clock", roles: BOTH },
  {
    label: "Temas",
    mentorLabel: "Temas de Mentoria Gratuita",
    href: "/admin/topics",
    icon: "tags",
    roles: BOTH,
  },
  { label: "Mentorias pagas", href: "/admin/paid-mentorships", icon: "credit-card", roles: BOTH },
  { label: "Agendamentos", href: "/admin/bookings", icon: "bookings", roles: BOTH },
  { label: "Conteudos", href: "/admin/content", icon: "content", roles: ADMIN },
  { label: "Trilhas", href: "/admin/trilhas", icon: "route", roles: ADMIN },
  { label: "Inscrições Trilhas", href: "/admin/trilha-enrollments", icon: "enrollments", roles: ADMIN },
  { label: "Vagas", href: "/admin/jobs", icon: "jobs", roles: ADMIN },
  { label: "Radar de vagas", href: `${JOBSTECH_URL}/radar`, icon: "radar", roles: ADMIN },
  { label: "Receber Vagas", href: "/admin/job-alerts", icon: "bell", roles: ADMIN },
  { label: "Sprints", href: "/admin/sprints", icon: "sprints", roles: BOTH },
  { label: "Dicas", href: "/admin/tips", icon: "tips", roles: ADMIN },
  { label: "Anúncios", href: "/admin/ads", icon: "ads", roles: ADMIN },
  { label: "Rastreamento", href: "/admin/tracking", icon: "tracking", roles: ADMIN },
  { label: "Mentorados", href: "/admin/mentees", icon: "mentees", roles: BOTH },
  { label: "Grupos", href: "/admin/groups", icon: "groups", roles: BOTH },
  { label: "Mentores", href: "/admin/mentors", icon: "mentors", roles: ADMIN },
  { label: "Oportunidades", href: "/admin/opportunities", icon: "opportunities", roles: BOTH },
  { label: "Processos Seletivos", href: "/admin/selection-processes", icon: "selection", roles: ADMIN },
  { label: "Perfil", href: "/admin/profile", icon: "profile", roles: BOTH },
  { label: "Configuracoes", href: "/admin/settings", icon: "settings", roles: BOTH },
]

/**
 * Prefixos de /admin que o mentor pode abrir. Subrotas herdam a permissão do
 * prefixo, exceto as listadas em MENTOR_BLOCKED_ADMIN_PATHS.
 */
export const MENTOR_ALLOWED_ADMIN_PATHS = [
  "/admin",
  "/admin/schedule",
  "/admin/slots",
  "/admin/topics",
  "/admin/paid-mentorships",
  "/admin/bookings",
  "/admin/sprints",
  "/admin/mentees",
  "/admin/groups",
  "/admin/opportunities",
  "/admin/profile",
  "/admin/settings",
] as const

/** Subrotas de prefixos liberados que continuam exclusivas do admin. */
export const MENTOR_BLOCKED_ADMIN_PATHS = [
  "/admin/sprints/templates",
  "/admin/sprints/empresa",
] as const

function matchesPrefix(pathname: string, prefix: string) {
  return pathname === prefix || pathname.startsWith(`${prefix}/`)
}

export function isAdminAreaRole(role: string | null | undefined): role is AdminAreaRole {
  return role === "admin" || role === "mentor"
}

export function canAccessAdminPath(role: string | null | undefined, pathname: string): boolean {
  if (role === "admin") return true
  if (role !== "mentor") return false

  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname
  if (!matchesPrefix(normalized, "/admin")) return false
  if (MENTOR_BLOCKED_ADMIN_PATHS.some((p) => matchesPrefix(normalized, p))) return false

  if (normalized === "/admin") return true
  return MENTOR_ALLOWED_ADMIN_PATHS.some((p) => p !== "/admin" && matchesPrefix(normalized, p))
}

export function getAdminNav(role: AdminAreaRole): { label: string; href: string; icon: AdminNavIcon }[] {
  return ADMIN_NAV.filter((item) => item.roles.includes(role)).map((item) => ({
    label: role === "mentor" && item.mentorLabel ? item.mentorLabel : item.label,
    href: item.href,
    icon: item.icon,
  }))
}

/** Converte um caminho legado /mentor/... para o equivalente em /admin. */
export function legacyMentorPathToAdmin(segments: readonly string[] | undefined): string {
  const rest = (segments ?? []).filter(Boolean).map(encodeURIComponent).join("/")
  return rest ? `/admin/${rest}` : "/admin"
}
