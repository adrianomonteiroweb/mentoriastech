import { and, asc, desc, eq, inArray, ne } from "drizzle-orm"
import {
  bookingAttachments,
  bookings,
  bookingTaskItems,
  bookingTasks,
  db,
  mentoringTopics,
  profiles,
} from "@/lib/db"
import { listNotesByBooking } from "@/lib/db/booking-notes"
import { bookingSelect } from "@/lib/db/booking-select"
import { toBooking, toMentoringTopic, toProfile } from "@/lib/db/mappers"
import { getMentorSettings } from "@/lib/db/mentor-settings"
import { toLegacyNotes } from "@/lib/follow-up/config"
import type { FollowUpAttachment, FollowUpData, FollowUpTask } from "@/lib/follow-up/types"
import {
  createMentorshipChecklistSnapshot,
  normalizeMentorshipChecklistSnapshot,
} from "@/lib/mentorship-checklist"
import type { Profile } from "@/lib/types/database"
import { isAdmin } from "@/lib/utils/mentor-scope"

/**
 * Tudo que o Acompanhamento mostra. Pressupõe `assertBookingAccess`; o mentor vê
 * só as próprias sessões com o mentorado e o admin vê todas.
 */
export async function getFollowUp(
  viewer: Pick<Profile, "id" | "role">,
  bookingId: string,
): Promise<FollowUpData | null> {
  const selectSessions = () =>
    db
      .select({ booking: bookingSelect, topic: mentoringTopics, profile: profiles })
      .from(bookings)
      .leftJoin(mentoringTopics, eq(bookings.topicId, mentoringTopics.id))
      .leftJoin(profiles, eq(bookings.menteeId, profiles.id))

  const [current] = await selectSessions().where(eq(bookings.id, bookingId)).limit(1)
  if (!current) return null

  const { menteeId, mentorId } = current.booking
  const others = menteeId
    ? await selectSessions()
        .where(
          and(
            eq(bookings.menteeId, menteeId),
            ne(bookings.id, bookingId),
            ne(bookings.status, "cancelled"),
            isAdmin(viewer) ? undefined : eq(bookings.mentorId, viewer.id),
          ),
        )
        .orderBy(desc(bookings.sessionDate), desc(bookings.createdAt))
    : []

  const sessionIds = [bookingId, ...others.map((row) => row.booking.id)]
  const [settings, notes, taskRows, attachmentRows] = await Promise.all([
    getMentorSettings(mentorId ?? viewer.id),
    listNotesByBooking(sessionIds, viewer.id),
    db
      .select()
      .from(bookingTasks)
      .where(inArray(bookingTasks.bookingId, sessionIds))
      .orderBy(asc(bookingTasks.sortOrder), asc(bookingTasks.createdAt)),
    db
      .select()
      .from(bookingAttachments)
      .where(inArray(bookingAttachments.bookingId, sessionIds))
      .orderBy(desc(bookingAttachments.createdAt)),
  ])

  const visibleTasks = taskRows.filter((task) => task.bookingId === bookingId || !task.completed)
  const itemRows = visibleTasks.length
    ? await db
        .select()
        .from(bookingTaskItems)
        .where(
          inArray(
            bookingTaskItems.taskId,
            visibleTasks.map((task) => task.id),
          ),
        )
        .orderBy(asc(bookingTaskItems.createdAt))
    : []

  const sessionDates = new Map(
    [current, ...others].map((row) => [row.booking.id, row.booking.sessionDate]),
  )
  const tasks: FollowUpTask[] = visibleTasks.map((task) => ({
    id: task.id,
    bookingId: task.bookingId,
    title: task.title,
    completed: task.completed,
    assignee: task.assignee,
    sessionDate: sessionDates.get(task.bookingId) ?? null,
    items: itemRows.filter((item) => item.taskId === task.id),
  }))

  const booking = toBooking(current.booking)
  return {
    booking: {
      ...booking,
      mentoring_topics: current.topic ? toMentoringTopic(current.topic) : null,
      profiles: current.profile ? toProfile(current.profile) : null,
    },
    noteTags: settings.noteTags,
    // Lista vazia salva na sessão é uma escolha do mentor; só null usa o padrão.
    checklist: booking.mentorship_checklist
      ? normalizeMentorshipChecklistSnapshot(booking.mentorship_checklist)
      : createMentorshipChecklistSnapshot(settings.checklist),
    notes: [...toLegacyNotes(booking), ...(notes.get(bookingId) ?? [])],
    tasks,
    otherSessions: others.map((row) => ({
      id: row.booking.id,
      sessionDate: row.booking.sessionDate,
      topicName: row.topic?.name ?? null,
      notes: [...toLegacyNotes(toBooking(row.booking)), ...(notes.get(row.booking.id) ?? [])],
      attachments: attachmentRows
        .filter((attachment) => attachment.bookingId === row.booking.id)
        .map(
          ({ id, type, title, content, fileUrl }): FollowUpAttachment => ({
            id,
            type,
            title,
            content,
            fileUrl,
          }),
        ),
    })),
  }
}
