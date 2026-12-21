import { NextResponse } from "next/server"
import { z } from "zod"
import { deleteNote, getVisibleNote, toFollowUpNote, updateNote } from "@/lib/db/booking-notes"
import { MAX_NOTE_LENGTH } from "@/lib/follow-up/config"
import { apiErrorResponse } from "@/lib/utils/api-error-response"
import { AuthError, requireMentorAccess } from "@/lib/utils/auth"
import { assertBookingAccess } from "@/lib/utils/mentor-scope"

interface RouteContext {
  params: Promise<{ id: string; noteId: string }>
}

const updateSchema = z.object({
  content: z.string().trim().min(1, "Escreva o registro.").max(MAX_NOTE_LENGTH).optional(),
  is_private: z.boolean().optional(),
})

async function authorizeNote(context: RouteContext) {
  const profile = await requireMentorAccess()
  const { id: bookingId, noteId } = await context.params
  await assertBookingAccess(profile, bookingId)

  const note = z.string().uuid().safeParse(noteId).success
    ? await getVisibleNote(noteId, bookingId, profile.id)
    : null
  if (!note) throw new AuthError("Registro nao encontrado", 404)
  return { note, profile }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { note, profile } = await authorizeNote(context)
    const parsed = updateSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Dados invalidos" },
        { status: 400 },
      )
    }

    // Privado é visível só para o autor: outra pessoa o tiraria de quem escreveu.
    if (parsed.data.is_private && note.authorId !== profile.id) {
      throw new AuthError("Só quem escreveu pode tornar o registro privado.", 403)
    }

    const updated = await updateNote(note.id, {
      content: parsed.data.content,
      isPrivate: parsed.data.is_private,
    })
    if (!updated) throw new AuthError("Registro nao encontrado", 404)
    return NextResponse.json({ data: toFollowUpNote(updated, profile.id) })
  } catch (error) {
    return apiErrorResponse(error, "[bookings/notes]")
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { note } = await authorizeNote(context)
    await deleteNote(note.id)
    return NextResponse.json({ success: true })
  } catch (error) {
    return apiErrorResponse(error, "[bookings/notes]")
  }
}
