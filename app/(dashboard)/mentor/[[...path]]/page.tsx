import { redirect } from "next/navigation"
import { legacyMentorPathToAdmin } from "@/lib/admin-access"

// A antiga área /mentor foi unificada em /admin (mentores veem apenas os
// próprios dados). Mantém links e favoritos antigos funcionando.
export default async function LegacyMentorRedirect({
  params,
}: {
  params: Promise<{ path?: string[] }>
}) {
  const { path } = await params
  redirect(legacyMentorPathToAdmin(path))
}
