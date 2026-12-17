import { and, asc, count, eq, isNull } from "drizzle-orm"
import { db, mentorTopics, mentoringTopics } from "@/lib/db"
import { normalizeTopicName } from "@/lib/booking/topic-groups"

/**
 * Temas de mentoria: o admin mantém o catálogo (mentoring_topics) e cada mentor
 * marca quais atende (mentor_topics). Só fica visível ao público o tema ativo que
 * tem ao menos um mentor.
 */

/** Temas no ar, um item por mentor que atende. */
export async function listOfferedTopics(mentorId?: string | null) {
  const rows = await db
    .select({ topic: mentoringTopics, mentorId: mentorTopics.mentorId })
    .from(mentorTopics)
    .innerJoin(mentoringTopics, eq(mentorTopics.topicId, mentoringTopics.id))
    .where(
      and(
        eq(mentoringTopics.isActive, true),
        mentorId ? eq(mentorTopics.mentorId, mentorId) : undefined,
      ),
    )
    .orderBy(asc(mentoringTopics.sortOrder), asc(mentoringTopics.name))
  return rows.map(({ topic, mentorId: offeredBy }) => ({ ...topic, mentorId: offeredBy }))
}

/** Catálogo do painel, com os mentores que marcaram cada tema. Sem os removidos. */
export async function listCatalogTopics() {
  const [topics, links] = await Promise.all([
    db
      .select()
      .from(mentoringTopics)
      .where(isNull(mentoringTopics.archivedAt))
      .orderBy(asc(mentoringTopics.sortOrder), asc(mentoringTopics.name)),
    db.select().from(mentorTopics),
  ])
  return topics.map((topic) => ({
    topic,
    mentorIds: links.filter((link) => link.topicId === topic.id).map((link) => link.mentorId),
  }))
}

/** Mentores que atendem o tema, se ele estiver no ar. */
export async function listTopicMentorIds(topicId: string): Promise<string[]> {
  const rows = await db
    .select({ mentorId: mentorTopics.mentorId })
    .from(mentorTopics)
    .innerJoin(mentoringTopics, eq(mentorTopics.topicId, mentoringTopics.id))
    .where(and(eq(mentorTopics.topicId, topicId), eq(mentoringTopics.isActive, true)))
  return rows.map((row) => row.mentorId)
}

export async function countActiveTopicsByMentor(): Promise<Map<string, number>> {
  const rows = await db
    .select({ mentorId: mentorTopics.mentorId, total: count() })
    .from(mentorTopics)
    .innerJoin(mentoringTopics, eq(mentorTopics.topicId, mentoringTopics.id))
    .where(eq(mentoringTopics.isActive, true))
    .groupBy(mentorTopics.mentorId)
  return new Map(rows.map((row) => [row.mentorId, Number(row.total)]))
}

export async function setMentorTopic(mentorId: string, topicId: string, selected: boolean) {
  if (selected) {
    await db.insert(mentorTopics).values({ mentorId, topicId }).onConflictDoNothing()
    return
  }
  await db
    .delete(mentorTopics)
    .where(and(eq(mentorTopics.mentorId, mentorId), eq(mentorTopics.topicId, topicId)))
}

/** O wizard junta temas pelo nome, então dois iguais virariam um só. */
export async function findTopicWithSameName(name: string, exceptId?: string) {
  const topics = await db
    .select({ id: mentoringTopics.id, name: mentoringTopics.name })
    .from(mentoringTopics)
    .where(isNull(mentoringTopics.archivedAt))
  const key = normalizeTopicName(name)
  return topics.find((t) => t.id !== exceptId && normalizeTopicName(t.name) === key) ?? null
}
