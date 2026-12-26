import { DashboardHeader } from "@/components/dashboard/dashboard-header"
import { GroupDetail } from "@/components/dashboard/admin/groups/group-detail"

export default async function AdminGroupPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <>
      <DashboardHeader title="Grupo" description="Pedidos, membros e dados do grupo" />
      <div className="p-4 md:p-6">
        <GroupDetail groupId={id} />
      </div>
    </>
  )
}
