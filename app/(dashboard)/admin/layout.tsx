import { redirect } from "next/navigation"
import { getProfile } from "@/lib/utils/auth"
import { isAdminAreaRole } from "@/lib/admin-access"
import { MentorFilterProvider } from "@/components/dashboard/admin/mentor-filter"

// Área compartilhada entre admin e mentores. Páginas exclusivas do admin ficam
// no route group (admin-only), que tem o próprio guard. O escopo dos dados por
// mentor é aplicado nas API routes.
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const profile = await getProfile()

  if (!profile) {
    redirect("/login?redirect=/admin")
  }

  if (!isAdminAreaRole(profile.role)) {
    redirect("/dashboard")
  }

  return (
    <MentorFilterProvider enabled={profile.role === "admin"}>{children}</MentorFilterProvider>
  )
}
