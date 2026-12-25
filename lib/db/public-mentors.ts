import { and, asc, eq, gte, inArray } from "drizzle-orm"
import { isDateBlocked, listBlockedPeriods, type BlockedPeriod } from "@/lib/db/blocked-periods"
import { listDraftHolds } from "@/lib/db/booking-conflicts"
import { bookings, db, mentoringSlots, paidMentorships, profiles } from "@/lib/db"
import { listOfferedTopics } from "@/lib/db/topics"
import { findCatalogTopic, type TopicTrack } from "@/lib/booking/topic-catalog"
import { getDaysFromSlots, getNextAvailableDate, type SlotRow } from "@/lib/booking/mentor-schedule"

export interface PublicMentorTopic {
  id: string
  name: string
  description: string | null
  track: TopicTrack | null
  sort_order: number
}

/**
 * Dados públicos de um mentor (home e wizard de agendamento).
 * NUNCA incluir email, whatsapp ou qualquer outro dado de contato privado.
 */
export interface PublicMentor {
  id: string
  name: string
  avatar_url: string | null
  bio: string | null
  linkedin_url: string | null
  instagram_url: string | null
  topics: PublicMentorTopic[]
  paid: { id: string; title: string }[]
  availableDays: number[]
  nextAvailableDate: string | null
}

export type MentorProfileRow = {
  id: string
  role: string
  fullName: string | null
  avatarUrl: string | null
  bio: string | null
  linkedinUrl: string | null
  instagramUrl?: string | null
}

export type MentorTopicRow = {
  id: string
  name: string
  description: string | null
  track?: TopicTrack | null
  sortOrder?: number
  mentorId: string
}

export type MentorPaidRow = {
  id: string
  title: string
  mentorId: string | null
}

const MENTOR_ROLES = ["admin", "mentor"] as const

/**
 * Monta a lista pública a partir das linhas do banco. Função pura: mapeia
 * campo a campo (whitelist), então colunas extras nas linhas nunca vazam.
 * Só entram mentores com ≥1 tema ativo ou mentoria paga ativa.
 */
export function buildPublicMentors(
  profileRows: MentorProfileRow[],
  topicRows: MentorTopicRow[],
  paidRows: MentorPaidRow[],
  slotsByMentor: Map<string, SlotRow[]> = new Map(),
  bookedByMentor: Map<string, Set<string>> = new Map(),
  blockedPeriods: BlockedPeriod[] = [],
): PublicMentor[] {
  const mentors: PublicMentor[] = []

  for (const profile of profileRows) {
    if (!(MENTOR_ROLES as readonly string[]).includes(profile.role)) continue

    const topics = topicRows
      .filter((topic) => topic.mentorId === profile.id)
      .map((topic) => ({
        id: topic.id,
        name: topic.name,
        description: topic.description ?? null,
        track: topic.track ?? findCatalogTopic(topic.name)?.track ?? null,
        sort_order: topic.sortOrder ?? 0,
      }))
    const paid = paidRows
      .filter((item) => item.mentorId === profile.id)
      .map((item) => ({ id: item.id, title: item.title }))

    if (topics.length === 0 && paid.length === 0) continue

    const slots = slotsByMentor.get(profile.id) ?? []
    const booked = bookedByMentor.get(profile.id) ?? new Set<string>()

    mentors.push({
      id: profile.id,
      name: profile.fullName?.trim() || "Mentor",
      avatar_url: profile.avatarUrl ?? null,
      bio: profile.bio?.trim() || null,
      linkedin_url: profile.linkedinUrl ?? null,
      instagram_url: profile.instagramUrl ?? null,
      topics,
      paid,
      availableDays: getDaysFromSlots(slots),
      nextAvailableDate: getNextAvailableDate(slots, booked, (date) =>
        isDateBlocked(blockedPeriods, profile.id, date),
      ),
    })
  }

  // Admin (mentor original) primeiro; depois por nome.
  return mentors.sort((a, b) => {
    const roleA = profileRows.find((p) => p.id === a.id)?.role === "admin" ? 0 : 1
    const roleB = profileRows.find((p) => p.id === b.id)?.role === "admin" ? 0 : 1
    if (roleA !== roleB) return roleA - roleB
    return a.name.localeCompare(b.name, "pt-BR")
  })
}

export async function listPublicMentors(): Promise<PublicMentor[]> {
  const todayStr = new Date().toISOString().split("T")[0]

  const [profileRows, topicRows, paidRows, slotRows, bookingRows, holdRows, blockedPeriods] = await Promise.all([
    db
      .select({
        id: profiles.id,
        role: profiles.role,
        fullName: profiles.fullName,
        avatarUrl: profiles.avatarUrl,
        bio: profiles.bio,
        linkedinUrl: profiles.linkedinUrl,
      })
      .from(profiles)
      .where(inArray(profiles.role, [...MENTOR_ROLES])),
    listOfferedTopics(),
    db
      .select({
        id: paidMentorships.id,
        title: paidMentorships.title,
        mentorId: paidMentorships.mentorId,
      })
      .from(paidMentorships)
      .where(eq(paidMentorships.isActive, true))
      .orderBy(asc(paidMentorships.sortOrder))
      .catch(() => [] as MentorPaidRow[]),
    db
      .select({
        mentorId: mentoringSlots.mentorId,
        dayOfWeek: mentoringSlots.dayOfWeek,
        rrule: mentoringSlots.rrule,
        startTime: mentoringSlots.startTime,
      })
      .from(mentoringSlots)
      .where(eq(mentoringSlots.isActive, true))
      .catch(() => [] as { mentorId: string; dayOfWeek: number | null; rrule: string | null; startTime: string }[]),
    db
      .select({
        mentorId: bookings.mentorId,
        sessionDate: bookings.sessionDate,
        startTime: bookings.startTime,
      })
      .from(bookings)
      .where(
        and(
          gte(bookings.sessionDate, todayStr),
          inArray(bookings.status, ["pending", "confirmed", "payment_pending", "paid", "scheduled"]),
        ),
      )
      .catch(() => [] as { mentorId: string | null; sessionDate: string | null; startTime: string | null }[]),
    listDraftHolds(todayStr).catch(() => []),
    listBlockedPeriods({ from: todayStr }).catch(() => []),
  ])

  // instagram_url é coluna nova — query isolada com .catch para não quebrar
  // a seção toda enquanto a migration não for rodada no banco.
  const mentorIds = profileRows.map((p) => p.id)
  const instagramRows = mentorIds.length
    ? await db
        .select({ id: profiles.id, instagramUrl: profiles.instagramUrl })
        .from(profiles)
        .where(inArray(profiles.id, mentorIds))
        .catch(() => [] as { id: string; instagramUrl: string | null }[])
    : []
  const instagramByMentor = new Map(instagramRows.map((r) => [r.id, r.instagramUrl ?? null]))

  // Injeta instagramUrl nas profileRows para buildPublicMentors
  const profileRowsWithInstagram = profileRows.map((p) => ({
    ...p,
    instagramUrl: instagramByMentor.get(p.id) ?? null,
  }))

  // Agrupa slots por mentor
  const slotsByMentor = new Map<string, SlotRow[]>()
  for (const s of slotRows) {
    const list = slotsByMentor.get(s.mentorId) ?? []
    list.push({ dayOfWeek: s.dayOfWeek, rrule: s.rrule, startTime: s.startTime, mentorId: s.mentorId })
    slotsByMentor.set(s.mentorId, list)
  }

  // Agrupa bookings por mentor como set de "YYYY-MM-DD HH:MM"
  const bookedByMentor = new Map<string, Set<string>>()
  for (const b of [...bookingRows, ...holdRows]) {
    if (!b.mentorId || !b.sessionDate || !b.startTime) continue
    const set = bookedByMentor.get(b.mentorId) ?? new Set<string>()
    set.add(`${b.sessionDate} ${b.startTime.substring(0, 5)}`)
    bookedByMentor.set(b.mentorId, set)
  }

  return buildPublicMentors(
    profileRowsWithInstagram,
    topicRows,
    paidRows,
    slotsByMentor,
    bookedByMentor,
    blockedPeriods,
  )
}
