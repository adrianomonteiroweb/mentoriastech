import { DashboardHeader } from "@/components/dashboard/dashboard-header"
import { GroupsList } from "@/components/dashboard/admin/groups/groups-list"

export default function AdminGroupsPage() {
  return (
    <>
      <DashboardHeader title="Grupos" description="Grupos de conversação, pedidos e membros" />
      <div className="p-4 md:p-6">
        <GroupsList />
      </div>
    </>
  )
}
