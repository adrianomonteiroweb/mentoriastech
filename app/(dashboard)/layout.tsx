import { redirect } from "next/navigation"
import { getProfile, getAdminViewEnabled } from "@/lib/utils/auth"
import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar"
import { SidebarNav } from "@/components/dashboard/sidebar-nav"
import type { UserRole } from "@/lib/types/database"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const profile = await getProfile()

  if (!profile) {
    redirect("/login?redirect=/dashboard")
  }

  const isActualAdmin = profile.role === "admin"
  const adminViewEnabled = isActualAdmin ? await getAdminViewEnabled() : false
  const effectiveRole: UserRole = isActualAdmin && !adminViewEnabled ? "mentee" : profile.role

  return (
    <SidebarProvider data-density="compact">
      <SidebarNav
        role={effectiveRole}
        userName={profile.full_name || profile.email || "Usuario"}
        avatarUrl={profile.avatar_url}
        isActualAdmin={isActualAdmin}
        adminViewEnabled={adminViewEnabled}
      />
      <SidebarInset className="min-w-0">
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  )
}
