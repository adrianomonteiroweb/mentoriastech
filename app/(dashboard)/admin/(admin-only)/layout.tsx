import { redirect } from "next/navigation"
import { getProfile } from "@/lib/utils/auth"

// Guard das páginas exclusivas do admin (mentores são redirecionados para /admin).
export default async function AdminOnlyLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const profile = await getProfile()

  if (!profile) {
    redirect("/login?redirect=/admin")
  }

  if (profile.role !== "admin") {
    redirect("/admin")
  }

  return <>{children}</>
}
