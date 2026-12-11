import { redirect } from "next/navigation"
import { DashboardHeader } from "@/components/dashboard/dashboard-header"
import { SprintsAdminPanel } from "@/components/dashboard/admin/sprints/sprints-admin-panel"
import { getProfile } from "@/lib/utils/auth"

export default async function AdminSprintsPage() {
  const profile = await getProfile()
  if (!profile) redirect("/login?redirect=/admin/sprints")

  return (
    <>
      <DashboardHeader
        title="Sprints"
        description="Simulador de sprint: acompanhe mentorados, candidaturas e dúvidas"
      />
      <div className="p-4 md:p-6">
        <SprintsAdminPanel basePath="/admin/sprints" showManagement={profile.role === "admin"} />
      </div>
    </>
  )
}
