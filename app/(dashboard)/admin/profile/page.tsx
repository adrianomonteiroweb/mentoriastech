import { DashboardHeader } from "@/components/dashboard/dashboard-header"
import { MentorProfileForm } from "@/components/dashboard/mentor/mentor-profile-form"

export default function AdminProfilePage() {
  return (
    <>
      <DashboardHeader title="Perfil" description="Sua foto e apresentação na página inicial" />
      <div className="p-4 md:p-6">
        <MentorProfileForm />
      </div>
    </>
  )
}
