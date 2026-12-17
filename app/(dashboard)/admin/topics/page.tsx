import { DashboardHeader } from "@/components/dashboard/dashboard-header"
import { TopicsTable } from "@/components/dashboard/admin/topics-table"

export default function AdminTopicsPage() {
  return (
    <>
      <DashboardHeader title="Temas" description="Temas das mentorias gratuitas e quem atende cada um" />
      <div className="p-4 md:p-6">
        <TopicsTable />
      </div>
    </>
  )
}
