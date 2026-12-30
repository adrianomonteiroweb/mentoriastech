import { NextResponse } from "next/server"
import { eq } from "drizzle-orm"
import { readBookingDraftToken } from "@/lib/auth/booking-draft-token"
import { getBookingDraft, getTopicForm } from "@/lib/booking/drafts"
import { bookingErrorResponse } from "@/lib/booking/error-response"
import { db, bookingDrafts } from "@/lib/db"
import { enforceToolRateLimit } from "@/lib/utils/tool-rate-limit"
import { uploadFile, UploadError } from "@/lib/utils/upload"

export const runtime = "nodejs"

const MAX_UPLOADS_PER_IP = 20
const MAX_FILE_SIZE_MB = 4

/** Faz upload de um arquivo de campo extra do tema e grava o URL no rascunho. */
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

    const fieldId = String(formData.get("fieldId") || "").trim()
    const { extras } = await getTopicForm(draft.answers)
    if (!extras.some((extra) => extra.id === fieldId && extra.type === "file")) {
      return NextResponse.json({ error: "Campo não identificado" }, { status: 400 })
    }

    const file = formData.get("file")
    if (!(file instanceof File) || file.size === 0) {
      return NextResponse.json({ error: "Arquivo não recebido" }, { status: 400 })
    }

    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      return NextResponse.json(
        { error: `Arquivo muito grande. Tamanho máximo: ${MAX_FILE_SIZE_MB} MB.` },
        { status: 413 },
      )
    }

    await enforceToolRateLimit(request, "booking_extras_file", MAX_UPLOADS_PER_IP)

    const { url } = await uploadFile(file, `booking-extras/${draft.id}`, "mentorship")

    const existing = draft.topicContext ?? {}
    await db
      .update(bookingDrafts)
      .set({ topicContext: { ...existing, [fieldId]: url }, updatedAt: new Date() })
      .where(eq(bookingDrafts.id, draft.id))

    return NextResponse.json({ url })
  } catch (error) {
    if (error instanceof UploadError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    return bookingErrorResponse(error, "[booking/draft/extras-file]")
  }
}
