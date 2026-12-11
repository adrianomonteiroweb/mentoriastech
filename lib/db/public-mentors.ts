import { asc, eq, inArray } from "drizzle-orm"
import { db, mentoringTopics, paidMentorships, profiles } from "@/lib/db"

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
  topics: { id: string; name: string; description: string | null }[]
  paid: { id: string; title: string }[]
}

export type MentorProfileRow = {
  id: string
  role: string
  fullName: string | null
  avatarUrl: string | null
  bio: string | null
  linkedinUrl: string | null
}

export type MentorTopicRow = {
  id: string
  name: string
  description: string | null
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
      }))
    const paid = paidRows
      .filter((item) => item.mentorId === profile.id)
      .map((item) => ({ id: item.id, title: item.title }))

    if (topics.length === 0 && paid.length === 0) continue

    mentors.push({
      id: profile.id,
      name: profile.fullName?.trim() || "Mentor",
      avatar_url: profile.avatarUrl ?? null,
      bio: profile.bio?.trim() || null,
      linkedin_url: profile.linkedinUrl ?? null,
      topics,
      paid,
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
  const [profileRows, topicRows, paidRows] = await Promise.all([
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
    db
      .select({
        id: mentoringTopics.id,
        name: mentoringTopics.name,
        description: mentoringTopics.description,
        mentorId: mentoringTopics.mentorId,
      })
      .from(mentoringTopics)
      .where(eq(mentoringTopics.isActive, true))
      .orderBy(asc(mentoringTopics.sortOrder)),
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
  ])

  return buildPublicMentors(profileRows, topicRows, paidRows)
}
