import { NextResponse } from "next/server"
import { readBookingDraftToken, signBookingDraftToken } from "@/lib/auth/booking-draft-token"
import { bookingAnswersSchema } from "@/lib/booking/answers-schema"
import {
  deleteBookingDraft,
  describeBookingDraft,
  getBookingDraft,
  saveBookingDraft,
} from "@/lib/booking/drafts"
import { bookingErrorResponse } from "@/lib/booking/error-response"
import { getMenteeAccessSession } from "@/lib/utils/mentee-access"
import { enforceToolRateLimit } from "@/lib/utils/tool-rate-limit"

const MAX_NEW_DRAFTS_PER_IP = 60

/** Cria o rascunho da solicitação ou, com o token dele, atualiza as respostas. */
export async function POST(request: Request) {
  try {
    const parsed = bookingAnswersSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Dados invalidos" },
        { status: 400 },
      )
    }

    const draftId = await readBookingDraftToken(request)
    const current = draftId ? await getBookingDraft(draftId) : null
    if (!current) await enforceToolRateLimit(request, "booking_draft", MAX_NEW_DRAFTS_PER_IP)

    const draft = await saveBookingDraft(parsed.data, current)
    const session = await getMenteeAccessSession()
    const isOwner = session?.email.trim().toLowerCase() === draft.email

    return NextResponse.json({
      token: await signBookingDraftToken(draft.id),
      ...(await describeBookingDraft(draft, isOwner)),
    })
  } catch (error) {
    return bookingErrorResponse(error, "[booking/draft]")
  }
}

export async function DELETE(request: Request) {
  try {
    const draftId = await readBookingDraftToken(request)
    if (!draftId) {
      return NextResponse.json({ error: "Rascunho não encontrado." }, { status: 401 })
    }
    await deleteBookingDraft(draftId)
    return NextResponse.json({ success: true })
  } catch (error) {
    return bookingErrorResponse(error, "[booking/draft]")
  }
}
