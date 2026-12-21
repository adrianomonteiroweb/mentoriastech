import { NextResponse } from "next/server"
import { logAuditEvent } from "@/lib/audit"
import { readBookingDraftToken } from "@/lib/auth/booking-draft-token"
import { saveDraftMaterials } from "@/lib/booking/draft-materials"
import { describeBookingDraft, getBookingDraft, getMissingMaterials } from "@/lib/booking/drafts"
import { bookingErrorResponse } from "@/lib/booking/error-response"
import { getMenteeAccessSession } from "@/lib/utils/mentee-access"
import { enforceToolRateLimit } from "@/lib/utils/tool-rate-limit"

export const runtime = "nodejs"

const MAX_UPLOADS_PER_IP = 40

/** Currículo e links do rascunho, com o token recebido em POST /api/booking/draft. */
export async function POST(request: Request) {
  try {
    const draftId = await readBookingDraftToken(request)
    const draft = draftId ? await getBookingDraft(draftId) : null
    if (!draft) {
      return NextResponse.json(
        { error: "Este rascunho expirou. Volte uma etapa e avance de novo." },
        { status: 401 },
      )
    }

    let formData: FormData
    try {
      formData = await request.formData()
    } catch {
      return NextResponse.json({ error: "Dados inválidos" }, { status: 400 })
    }

    const session = await getMenteeAccessSession()
    const isOwner = session?.email.trim().toLowerCase() === draft.email
    if (formData.get("resume") instanceof File) {
      await enforceToolRateLimit(request, "booking_materials", MAX_UPLOADS_PER_IP)
    }

    const updated = await saveDraftMaterials({ draft, formData, isOwner })

    await logAuditEvent({
      targetUserId: draft.profileId,
      action: "booking_materials_uploaded",
      route: new URL(request.url).pathname,
      request,
      metadata: { draftId: draft.id },
    })

    return NextResponse.json({
      missing: getMissingMaterials(updated),
      ...(await describeBookingDraft(updated, isOwner)),
    })
  } catch (error) {
    return bookingErrorResponse(error, "[booking/draft/materials]")
  }
}
