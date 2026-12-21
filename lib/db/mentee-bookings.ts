import { and, desc, eq, or, sql } from "drizzle-orm"
import { listNotesForMentee } from "@/lib/db/booking-notes"
import { bookings, db, mentoringTopics, profiles } from "@/lib/db"

export interface MenteeBookingItem {
  id: string
  sessionDate: string | null
  startTime: string | null
  topicName: string | null
  status: string
  bookingType: string
  topicsDiscussed: string | null
  menteeStrengths: string | null
  menteeGrowthAreas: string | null
  adminNotes: string | null
  aiSummary: string | null
  notes: string | null
  guestName: string | null
  googleMeetUrl: string | null
  mentorshipChecklist: { id: string; label: string; checked: boolean }[] | null
  /** Triagem e materiais enviados na solicitação */
  menteeStage: string | null
  menteeGoal: string | null
  linkedinUrl: string | null
  githubUrl: string | null
  portfolioUrl: string | null
  resumeId: string | null
  createdAt: Date
  taskCount: number
  taskCompletedCount: number
  attachmentCount: number
}

export interface MenteeBookingDetail extends MenteeBookingItem {
  /** Registros do mentor visíveis ao mentorado, liberados quando a sessão é concluída */
  mentorNotes: { id: string; tagLabel: string; content: string }[]
}

// Via to_jsonb p/ não quebrar caso a migração de triagem ainda não tenha rodado.
const preparationSelect = {
  menteeStage: sql<string | null>`to_jsonb(bookings) ->> 'mentee_stage'`,
  menteeGoal: sql<string | null>`to_jsonb(bookings) ->> 'mentee_goal'`,
  linkedinUrl: sql<string | null>`to_jsonb(bookings) ->> 'linkedin_url'`,
  githubUrl: sql<string | null>`to_jsonb(bookings) ->> 'github_url'`,
  portfolioUrl: sql<string | null>`to_jsonb(bookings) ->> 'portfolio_url'`,
  resumeId: sql<string | null>`to_jsonb(bookings) ->> 'resume_id'`,
}

export async function getMenteeBookingsByEmail(
  email: string,
): Promise<MenteeBookingItem[]> {
  const normalized = email.trim().toLowerCase()

  const rows = await db
    .select({
      id: bookings.id,
      sessionDate: bookings.sessionDate,
      startTime: bookings.startTime,
      topicName: mentoringTopics.name,
      status: bookings.status,
      bookingType: bookings.bookingType,
      topicsDiscussed: bookings.topicsDiscussed,
      menteeStrengths: bookings.menteeStrengths,
      menteeGrowthAreas: bookings.menteeGrowthAreas,
      adminNotes: bookings.adminNotes,
      // Lê via to_jsonb p/ não quebrar caso a migração de IA ainda não tenha rodado.
      aiSummary: sql<string | null>`to_jsonb(bookings) ->> 'ai_summary'`,
      notes: bookings.notes,
      guestName: bookings.guestName,
      googleMeetUrl: bookings.googleMeetUrl,
      mentorshipChecklist: bookings.mentorshipChecklist,
      ...preparationSelect,
      createdAt: bookings.createdAt,
      taskCount: sql<number>`COALESCE((SELECT COUNT(*)::int FROM booking_tasks bt WHERE bt.booking_id = ${bookings.id} AND bt.assignee = 'mentee'), 0)`,
      taskCompletedCount: sql<number>`COALESCE((SELECT COUNT(*)::int FROM booking_tasks bt WHERE bt.booking_id = ${bookings.id} AND bt.assignee = 'mentee' AND bt.completed = true), 0)`,
      attachmentCount: sql<number>`COALESCE((SELECT COUNT(*)::int FROM booking_attachments ba WHERE ba.booking_id = ${bookings.id}), 0)`,
    })
    .from(bookings)
    .leftJoin(mentoringTopics, eq(bookings.topicId, mentoringTopics.id))
    .leftJoin(profiles, eq(bookings.menteeId, profiles.id))
    .where(
      and(
        eq(bookings.status, "completed"),
        or(
          eq(bookings.guestEmail, normalized),
          eq(profiles.email, normalized),
        ),
        or(
          sql`${bookings.topicsDiscussed} IS NOT NULL AND ${bookings.topicsDiscussed} <> ''`,
          sql`${bookings.menteeStrengths} IS NOT NULL AND ${bookings.menteeStrengths} <> ''`,
          sql`${bookings.menteeGrowthAreas} IS NOT NULL AND ${bookings.menteeGrowthAreas} <> ''`,
          sql`${bookings.adminNotes} IS NOT NULL AND ${bookings.adminNotes} <> ''`,
          sql`EXISTS (SELECT 1 FROM booking_notes bn WHERE bn.booking_id = ${bookings.id} AND bn.is_private = false)`,
          sql`EXISTS (SELECT 1 FROM booking_attachments ba WHERE ba.booking_id = ${bookings.id})`,
        ),
      ),
    )
    .orderBy(desc(bookings.sessionDate), desc(bookings.createdAt))

  return rows
}

export async function getAllMenteeBookingsByEmail(
  email: string,
): Promise<MenteeBookingItem[]> {
  const normalized = email.trim().toLowerCase()

  const rows = await db
    .select({
      id: bookings.id,
      sessionDate: bookings.sessionDate,
      startTime: bookings.startTime,
      topicName: mentoringTopics.name,
      status: bookings.status,
      bookingType: bookings.bookingType,
      topicsDiscussed: bookings.topicsDiscussed,
      menteeStrengths: bookings.menteeStrengths,
      menteeGrowthAreas: bookings.menteeGrowthAreas,
      adminNotes: bookings.adminNotes,
      // Lê via to_jsonb p/ não quebrar caso a migração de IA ainda não tenha rodado.
      aiSummary: sql<string | null>`to_jsonb(bookings) ->> 'ai_summary'`,
      notes: bookings.notes,
      guestName: bookings.guestName,
      googleMeetUrl: bookings.googleMeetUrl,
      mentorshipChecklist: bookings.mentorshipChecklist,
      ...preparationSelect,
      createdAt: bookings.createdAt,
      taskCount: sql<number>`COALESCE((SELECT COUNT(*)::int FROM booking_tasks bt WHERE bt.booking_id = ${bookings.id} AND bt.assignee = 'mentee'), 0)`,
      taskCompletedCount: sql<number>`COALESCE((SELECT COUNT(*)::int FROM booking_tasks bt WHERE bt.booking_id = ${bookings.id} AND bt.assignee = 'mentee' AND bt.completed = true), 0)`,
      attachmentCount: sql<number>`COALESCE((SELECT COUNT(*)::int FROM booking_attachments ba WHERE ba.booking_id = ${bookings.id}), 0)`,
    })
    .from(bookings)
    .leftJoin(mentoringTopics, eq(bookings.topicId, mentoringTopics.id))
    .leftJoin(profiles, eq(bookings.menteeId, profiles.id))
    .where(
      and(
        or(
          eq(bookings.guestEmail, normalized),
          eq(profiles.email, normalized),
        ),
        sql`${bookings.status} != 'cancelled'`,
      ),
    )
    .orderBy(desc(bookings.sessionDate), desc(bookings.createdAt))

  return rows
}

export async function getMenteeBookingByIdForEmail(
  bookingId: string,
  email: string,
): Promise<MenteeBookingDetail | null> {
  const normalized = email.trim().toLowerCase()

  const [row] = await db
    .select({
      id: bookings.id,
      sessionDate: bookings.sessionDate,
      startTime: bookings.startTime,
      topicName: mentoringTopics.name,
      status: bookings.status,
      bookingType: bookings.bookingType,
      topicsDiscussed: bookings.topicsDiscussed,
      menteeStrengths: bookings.menteeStrengths,
      menteeGrowthAreas: bookings.menteeGrowthAreas,
      adminNotes: bookings.adminNotes,
      // Lê via to_jsonb p/ não quebrar caso a migração de IA ainda não tenha rodado.
      aiSummary: sql<string | null>`to_jsonb(bookings) ->> 'ai_summary'`,
      notes: bookings.notes,
      guestName: bookings.guestName,
      googleMeetUrl: bookings.googleMeetUrl,
      mentorshipChecklist: bookings.mentorshipChecklist,
      ...preparationSelect,
      createdAt: bookings.createdAt,
      taskCount: sql<number>`COALESCE((SELECT COUNT(*)::int FROM booking_tasks bt WHERE bt.booking_id = ${bookings.id} AND bt.assignee = 'mentee'), 0)`,
      taskCompletedCount: sql<number>`COALESCE((SELECT COUNT(*)::int FROM booking_tasks bt WHERE bt.booking_id = ${bookings.id} AND bt.assignee = 'mentee' AND bt.completed = true), 0)`,
      attachmentCount: sql<number>`COALESCE((SELECT COUNT(*)::int FROM booking_attachments ba WHERE ba.booking_id = ${bookings.id}), 0)`,
    })
    .from(bookings)
    .leftJoin(mentoringTopics, eq(bookings.topicId, mentoringTopics.id))
    .leftJoin(profiles, eq(bookings.menteeId, profiles.id))
    .where(
      and(
        eq(bookings.id, bookingId),
        or(
          eq(bookings.guestEmail, normalized),
          eq(profiles.email, normalized),
        ),
      ),
    )
    .limit(1)

  if (!row) return null
  return {
    ...row,
    mentorNotes: row.status === "completed" ? await listNotesForMentee(row.id) : [],
  }
}
