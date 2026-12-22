import { redirect } from "next/navigation"
import { MentoriasShell } from "@/components/minhas-mentorias/layout/mentorias-shell"
import { ProfileAssets } from "@/components/minhas-mentorias/profile-assets"
import { getMenteeAccessSession } from "@/lib/utils/mentee-access"

export const dynamic = "force-dynamic"

export default async function DadosPage() {
  const session = await getMenteeAccessSession()

  if (!session) {
    redirect("/minhas-mentorias")
  }

  return (
    <MentoriasShell email={session.email} title="Dados">
      <div className="mx-auto max-w-2xl px-4 py-6">
        <section aria-label="Dados opcionais do perfil">
          <h2 className="text-base font-semibold text-muted-foreground mb-3">
            Dados Opcionais
          </h2>
          <ProfileAssets />
        </section>
      </div>
    </MentoriasShell>
  )
}
