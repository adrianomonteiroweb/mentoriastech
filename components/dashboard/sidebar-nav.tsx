"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  Award,
  BarChart3,
  BellRing,
  BookOpen,
  Briefcase,
  CalendarDays,
  ClipboardList,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  FileText,
  Home,
  Lightbulb,
  Link2,
  LogOut,
  Megaphone,
  PlusCircle,
  Route,
  Settings,
  SquareKanban,
  Tags,
  Target,
  TrendingUp,
  User,
  UserCog,
  Users,
} from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from "@/components/ui/sidebar"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { getAdminNav, type AdminNavIcon } from "@/lib/admin-access"
import type { UserRole } from "@/lib/types/database"
import { useRouter } from "next/navigation"

interface NavItem {
  label: string
  href: string
  icon: React.ElementType
}

const ADMIN_NAV_ICONS: Record<AdminNavIcon, React.ElementType> = {
  overview: BarChart3,
  calendar: CalendarDays,
  clock: Clock,
  tags: Tags,
  "credit-card": CreditCard,
  bookings: BookOpen,
  content: FileText,
  route: Route,
  enrollments: ClipboardList,
  jobs: Briefcase,
  radar: TrendingUp,
  bell: BellRing,
  sprints: SquareKanban,
  tips: Lightbulb,
  ads: Megaphone,
  tracking: Link2,
  mentees: Users,
  mentors: UserCog,
  opportunities: Target,
  selection: Award,
  profile: User,
  settings: Settings,
}

function adminAreaItems(role: "admin" | "mentor"): NavItem[] {
  return getAdminNav(role).map((item) => ({
    label: item.label,
    href: item.href,
    icon: ADMIN_NAV_ICONS[item.icon],
  }))
}

const NAV_ITEMS: Record<UserRole, NavItem[]> = {
  admin: adminAreaItems("admin"),
  mentor: adminAreaItems("mentor"),
  mentee: [
    { label: "Visao Geral", href: "/mentee", icon: Home },
    { label: "Perfil", href: "/mentee/profile", icon: User },
    { label: "Agendamentos", href: "/mentee/bookings", icon: BookOpen },
    { label: "Nova Mentoria", href: "/mentee/bookings/new", icon: PlusCircle },
    { label: "Radar de vagas", href: "/jobs/insights", icon: TrendingUp },
  ],
  hr: [
    { label: "Visao Geral", href: "/hr", icon: Home },
    { label: "Vagas", href: "/hr/jobs", icon: Briefcase },
    { label: "Nova Vaga", href: "/hr/jobs/new", icon: PlusCircle },
    { label: "Radar de vagas", href: "/jobs/insights", icon: TrendingUp },
    { label: "Mentorados", href: "/hr/mentees", icon: Users },
  ],
}

interface SidebarNavProps {
  role: UserRole
  userName: string
  avatarUrl?: string | null
  isActualAdmin?: boolean
  adminViewEnabled?: boolean
}

export function SidebarNav({ role, userName, avatarUrl, isActualAdmin, adminViewEnabled }: SidebarNavProps) {
  const pathname = usePathname()
  const router = useRouter()
  const items = NAV_ITEMS[role] || NAV_ITEMS.mentee
  // Admin e mentor compartilham a área /admin.
  const homeHref = role === "mentor" ? "/admin" : `/${role}`

  const initials = userName
    ? userName
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : "U"

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" })
    router.push("/login")
    router.refresh()
  }

  async function handleToggleAdminView() {
    await fetch("/api/admin/admin-view", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !adminViewEnabled }),
    })
    router.refresh()
  }

  return (
    <Sidebar>
      <SidebarHeader className="border-b border-border px-4 py-3">
        <Link href="/" className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground text-xs font-bold">
            &lt;/&gt;
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-semibold">MentoriasTech</span>
            <span className="text-xs text-muted-foreground capitalize">{role}</span>
          </div>
        </Link>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {items.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== homeHref &&
                    pathname.startsWith(item.href))
                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton asChild isActive={isActive}>
                      <Link href={item.href}>
                        <item.icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-border p-3">
        {isActualAdmin && (
          <button
            onClick={handleToggleAdminView}
            className="mb-2 flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-xs text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            title={adminViewEnabled ? "Desativar visão admin" : "Ativar visão admin"}
          >
            {adminViewEnabled ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
            <span>{adminViewEnabled ? "Desativar visão admin" : "Ativar visão admin"}</span>
          </button>
        )}
        <div className="flex items-center gap-3">
          <Avatar className="h-8 w-8">
            {avatarUrl ? <AvatarImage src={avatarUrl} alt={userName} className="object-cover" /> : null}
            <AvatarFallback className="text-xs">{initials}</AvatarFallback>
          </Avatar>
          <div className="flex flex-1 flex-col overflow-hidden">
            <span className="truncate text-sm font-medium">{userName}</span>
          </div>
          <button
            onClick={handleLogout}
            className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
            title="Sair"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  )
}
