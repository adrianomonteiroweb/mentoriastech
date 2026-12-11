import { redirect } from "next/navigation"
import { getProfile } from "@/lib/utils/auth"
import { AdminSettings } from "@/components/dashboard/admin/admin-settings"
import { MentorSettings } from "@/components/dashboard/mentor-settings"

export default async function SettingsPage() {
  const profile = await getProfile()
  if (!profile) redirect("/login?redirect=/admin/settings")

  // Mentores só ajustam a própria conta (Google Calendar e senha); as
  // configurações da plataforma (checklist, prompts, tokens de bot) são do admin.
  return profile.role === "admin" ? <AdminSettings /> : <MentorSettings />
}
