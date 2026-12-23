import { redirect } from "next/navigation"
import { getProfile, getAdminViewEnabled } from "@/lib/utils/auth"

export default async function DashboardPage() {
  const profile = await getProfile()

  if (!profile) {
    redirect("/login")
  }

  // Redirecionar para o dashboard da role do usuário
  switch (profile.role) {
    case "admin":
      redirect((await getAdminViewEnabled()) ? "/admin" : "/mentee")
    case "mentor":
      redirect("/admin")
    case "hr":
      redirect("/hr")
    default:
      redirect("/mentee")
  }
}
