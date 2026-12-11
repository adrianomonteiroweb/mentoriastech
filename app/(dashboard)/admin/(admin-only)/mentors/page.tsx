import { redirect } from "next/navigation"
import { DashboardHeader } from "@/components/dashboard/dashboard-header"
import { MentorsManager } from "@/components/dashboard/admin/mentors-manager"
import { getProfile } from "@/lib/utils/auth"

export default async function AdminMentorsPage() {
  const profile = await getProfile()
  if (!profile) redirect("/login?redirect=/admin/mentors")

  return (
    <>
      <DashboardHeader title="Mentores" description="Criar, editar e desativar contas de mentores" />
      <div className="p-4 md:p-6">
        <MentorsManager currentUserId={profile.id} />
      </div>
    </>
  )
}
