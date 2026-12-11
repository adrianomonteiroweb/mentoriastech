import { redirect } from "next/navigation"
import { DashboardHeader } from "@/components/dashboard/dashboard-header"
import { DashboardContent } from "@/components/dashboard/admin/dashboard-content"
import { StatsCards } from "@/components/dashboard/admin/stats-cards"
import { TopicRanking } from "@/components/dashboard/admin/topic-ranking"
import { getProfile } from "@/lib/utils/auth"

export default async function AdminDashboardPage() {
  const profile = await getProfile()
  if (!profile) redirect("/login?redirect=/admin")

  if (profile.role === "mentor") {
    return (
      <>
        <DashboardHeader title="Visao Geral" description="Painel do mentor" />
        <div className="p-4 md:p-6 flex flex-col gap-6">
          <StatsCards mentorView />
          <TopicRanking />
        </div>
      </>
    )
  }

  return (
    <>
      <DashboardHeader title="Visao Geral" description="Painel administrativo" />
      <div className="p-4 md:p-6">
        <DashboardContent />
      </div>
    </>
  )
}
