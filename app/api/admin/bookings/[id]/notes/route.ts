import { NextResponse } from "next/server"
import { z } from "zod"
import { createNote, toFollowUpNote } from "@/lib/db/booking-notes"
import { getMentorSettings } from "@/lib/db/mentor-settings"
import { MAX_NOTE_LENGTH } from "@/lib/follow-up/config"
import { apiErrorResponse } from "@/lib/utils/api-error-response"
import { requireMentorAccess } from "@/lib/utils/auth"
import { assertBookingAccess } from "@/lib/utils/mentor-scope"

const createSchema = z.object({
  content: z.string().trim().min(1, "Escreva o registro.").max(MAX_NOTE_LENGTH),
  tag_id: z.string().min(1),
  is_private: z.boolean().default(false),
})

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const profile = await requireMentorAccess()
    const { id: bookingId } = await params
    const { mentorId } = await assertBookingAccess(profile, bookingId)

    const parsed = createSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Dados invalidos" },
        { status: 400 },
      )
    }

    const { noteTags } = await getMentorSettings(mentorId ?? profile.id)
    const tag = noteTags.find((item) => item.id === parsed.data.tag_id)
    if (!tag) {
      return NextResponse.json(
        { error: "Esta etiqueta foi removida. Escolha outra." },
        { status: 400 },
      )
    }

    const note = await createNote({
      bookingId,
      authorId: profile.id,
      tagId: tag.id,
      tagLabel: tag.label,
      content: parsed.data.content,
      isPrivate: parsed.data.is_private,
    })
    return NextResponse.json({ data: toFollowUpNote(note, profile.id) }, { status: 201 })
  } catch (error) {
    return apiErrorResponse(error, "[bookings/notes]")
  }
}
