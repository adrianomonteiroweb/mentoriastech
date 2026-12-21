import { and, asc, eq, inArray } from "drizzle-orm"
import { bookingNotes, db, type BookingNote } from "@/lib/db"
import type { FollowUpNote } from "@/lib/follow-up/config"

/** "Só eu vejo" vale também para o admin: registro privado é só de quem escreveu. */
function canSeeNote(note: Pick<BookingNote, "isPrivate" | "authorId">, viewerId: string) {
  return !note.isPrivate || note.authorId === viewerId
}

export function toFollowUpNote(note: BookingNote, viewerId: string): FollowUpNote {
  return {
    id: note.id,
    tagId: note.tagId,
    tagLabel: note.tagLabel,
    content: note.content,
    isPrivate: note.isPrivate,
    isMine: note.authorId === viewerId,
    isLegacy: false,
  }
}

/** Registros das sessões que `viewerId` pode ver, por mentoria. */
export async function listNotesByBooking(bookingIds: string[], viewerId: string) {
  const byBooking = new Map<string, FollowUpNote[]>()
  if (bookingIds.length === 0) return byBooking

  const rows = await db
    .select()
    .from(bookingNotes)
    .where(inArray(bookingNotes.bookingId, bookingIds))
    .orderBy(asc(bookingNotes.createdAt))

  for (const row of rows) {
    if (!canSeeNote(row, viewerId)) continue
    byBooking.set(row.bookingId, [...(byBooking.get(row.bookingId) ?? []), toFollowUpNote(row, viewerId)])
  }
  return byBooking
}

/** O que o mentorado pode ler. Nunca inclui registros privados. */
export async function listNotesForMentee(bookingId: string) {
  return db
    .select({
      id: bookingNotes.id,
      tagLabel: bookingNotes.tagLabel,
      content: bookingNotes.content,
    })
    .from(bookingNotes)
    .where(and(eq(bookingNotes.bookingId, bookingId), eq(bookingNotes.isPrivate, false)))
    .orderBy(asc(bookingNotes.createdAt))
}

/** Registro da mentoria, ou null se não existir ou não for visível para `viewerId`. */
export async function getVisibleNote(noteId: string, bookingId: string, viewerId: string) {
  const [note] = await db
    .select()
    .from(bookingNotes)
    .where(and(eq(bookingNotes.id, noteId), eq(bookingNotes.bookingId, bookingId)))
    .limit(1)
  return note && canSeeNote(note, viewerId) ? note : null
}

export async function createNote(
  data: Pick<
    typeof bookingNotes.$inferInsert,
    "bookingId" | "authorId" | "tagId" | "tagLabel" | "content" | "isPrivate"
  >,
) {
  const [note] = await db.insert(bookingNotes).values(data).returning()
  return note
}

export async function updateNote(
  noteId: string,
  data: Partial<Pick<BookingNote, "content" | "isPrivate">>,
) {
  const [note] = await db
    .update(bookingNotes)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(bookingNotes.id, noteId))
    .returning()
  return note ?? null
}

export async function deleteNote(noteId: string) {
  await db.delete(bookingNotes).where(eq(bookingNotes.id, noteId))
}
