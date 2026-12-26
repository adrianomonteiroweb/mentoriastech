import { and, eq } from "drizzle-orm"
import { bookings, communityGroups, db, mentoringSlots, mentorTopics, opportunities } from "@/lib/db"
import { AuthError } from "@/lib/utils/auth"
import type { Profile } from "@/lib/types/database"

/**
 * Escopo de dados por mentor na área /admin.
 *
 * - admin: enxerga tudo.
 * - mentor: só agendamentos com o próprio mentor_id e mentorados que tenham ao
 *   menos um agendamento com ele.
 *
 * Recursos de outro mentor respondem 404 (e não 403) para não revelar que o id
 * existe.
 */

type ScopedProfile = Pick<Profile, "id" | "role">

export function isAdmin(profile: ScopedProfile): boolean {
  return profile.role === "admin"
}

/**
 * Mentor que deve ser usado para filtrar listagens: o admin pode escolher um
 * mentor via query string (ou ver o próprio por padrão); o mentor sempre vê os
 * próprios dados, ignorando qualquer parâmetro enviado.
 */
export function resolveScopedMentorId(
  profile: ScopedProfile,
  requestedMentorId: string | null | undefined,
): string {
  if (isAdmin(profile)) return requestedMentorId || profile.id
  return profile.id
}

/** Regra pura: o perfil pode ver/alterar um agendamento deste mentor? */
export function canAccessBooking(profile: ScopedProfile, bookingMentorId: string | null | undefined): boolean {
  return isAdmin(profile) || (!!bookingMentorId && bookingMentorId === profile.id)
}

/** Garante acesso ao agendamento e devolve o mentor_id dele. */
export async function assertBookingAccess(
  profile: ScopedProfile,
  bookingId: string,
): Promise<{ mentorId: string | null; menteeId: string | null; topicId: string | null }> {
  const [row] = await db
    .select({
      mentorId: bookings.mentorId,
      menteeId: bookings.menteeId,
      topicId: bookings.topicId,
    })
    .from(bookings)
    .where(eq(bookings.id, bookingId))
    .limit(1)

  if (!row) throw new AuthError("Agendamento nao encontrado", 404)
  if (!canAccessBooking(profile, row.mentorId)) {
    throw new AuthError("Agendamento nao encontrado", 404)
  }

  return row
}

/** Mentor só acessa mentorado com quem tem (ou teve) agendamento. */
export async function assertMenteeAccess(profile: ScopedProfile, menteeId: string): Promise<void> {
  if (isAdmin(profile)) return

  const [link] = await db
    .select({ id: bookings.id })
    .from(bookings)
    .where(and(eq(bookings.menteeId, menteeId), eq(bookings.mentorId, profile.id)))
    .limit(1)

  if (!link) throw new AuthError("Mentorado nao encontrado", 404)
}

/** Garante acesso à oportunidade via o mentorado dono dela. */
export async function assertOpportunityAccess(
  profile: ScopedProfile,
  opportunityId: string,
): Promise<{ profileId: string }> {
  const [row] = await db
    .select({ profileId: opportunities.profileId })
    .from(opportunities)
    .where(eq(opportunities.id, opportunityId))
    .limit(1)

  if (!row) throw new AuthError("Oportunidade nao encontrada", 404)
  await assertMenteeAccess(profile, row.profileId).catch(() => {
    throw new AuthError("Oportunidade nao encontrada", 404)
  })
  return row
}

/** Admin acessa qualquer grupo; mentor, só os que ele é responsável. */
export async function assertGroupAccess(profile: ScopedProfile, groupId: string) {
  const isUuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(groupId)
  const [group] = isUuid
    ? await db.select().from(communityGroups).where(eq(communityGroups.id, groupId)).limit(1)
    : []
  if (!group || (!isAdmin(profile) && group.responsibleId !== profile.id)) {
    throw new AuthError("Grupo não encontrado", 404)
  }
  return group
}

export async function isTopicOfferedBy(topicId: string, mentorId: string): Promise<boolean> {
  const [row] = await db
    .select({ topicId: mentorTopics.topicId })
    .from(mentorTopics)
    .where(and(eq(mentorTopics.topicId, topicId), eq(mentorTopics.mentorId, mentorId)))
    .limit(1)
  return Boolean(row)
}

export async function isSlotOwnedBy(slotId: string, mentorId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: mentoringSlots.id })
    .from(mentoringSlots)
    .where(and(eq(mentoringSlots.id, slotId), eq(mentoringSlots.mentorId, mentorId)))
    .limit(1)
  return Boolean(row)
}
