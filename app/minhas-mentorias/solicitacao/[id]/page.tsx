import { redirect } from "next/navigation"
import { UnifiedBookingForm } from "@/components/booking/unified-booking-form"
import { MentoriasShell } from "@/components/minhas-mentorias/layout/mentorias-shell"
import { signBookingDraftToken } from "@/lib/auth/booking-draft-token"
import { describeBookingDraft, getBookingDraft } from "@/lib/booking/drafts"
import { getMenteeAccessSession } from "@/lib/utils/mentee-access"

export const dynamic = "force-dynamic"

interface PageProps {
  params: Promise<{ id: string }>
}

/** Continua uma solicitação que ainda não foi enviada ao mentor. */
export default async function SolicitacaoPage({ params }: PageProps) {
  const session = await getMenteeAccessSession()
  if (!session) redirect("/minhas-mentorias")

  const { id } = await params
  const draft = await getBookingDraft(id)
  // Já enviado, descartado ou de outra pessoa: o histórico mostra a situação atual.
  if (!draft || draft.email !== session.email.trim().toLowerCase()) {
    redirect("/minhas-mentorias/historico")
  }

  return (
    <MentoriasShell email={session.email}>
      <div className="mx-auto max-w-3xl px-4 py-6">
        <h1 className="title-display mb-4 text-3xl sm:text-4xl">Terminar solicitação</h1>
        <div className="rounded-3xl border border-border bg-card p-4 sm:p-6">
          <UnifiedBookingForm
            initialDraft={{
              token: await signBookingDraftToken(draft.id),
              answers: draft.answers,
              details: await describeBookingDraft(draft, true),
            }}
          />
        </div>
      </div>
    </MentoriasShell>
  )
}
