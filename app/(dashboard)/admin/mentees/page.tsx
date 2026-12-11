import { Suspense } from "react"
import { redirect } from "next/navigation"
import { DashboardHeader } from "@/components/dashboard/dashboard-header"
import { MenteesTable } from "@/components/dashboard/admin/mentees-table"
import { getProfile } from "@/lib/utils/auth"

export default async function AdminMenteesPage() {
  const profile = await getProfile()
  if (!profile) redirect("/login?redirect=/admin/mentees")
  const isAdmin = profile.role === "admin"

  return (
    <>
      <DashboardHeader
        title="Mentorados"
        description={isAdmin ? "Visualizar todos os mentorados cadastrados" : "Visualizar seus mentorados"}
      />
      <div className="p-4 md:p-6">
        <Suspense>
          <MenteesTable canManage showSelectionProcesses={isAdmin} canDelete={isAdmin} />
        </Suspense>
      </div>
    </>
  )
}
