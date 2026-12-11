/**
 * Agrupa temas de vários mentores pelo nome normalizado.
 *
 * Cada mentor cria seus próprios temas (linhas separadas), então o mesmo tema
 * pode existir várias vezes com o mesmo nome. No wizard mostramos um item por
 * nome e, se houver mais de um mentor, o visitante escolhe com quem conversar.
 */

export interface GroupableTopic {
  id: string
  name: string
  description: string | null
  mentorId?: string | null
  mentorName?: string | null
  avatarUrl?: string | null
}

export interface TopicMentorOption {
  mentorId: string
  topicId: string
  mentorName: string
  avatarUrl: string | null
}

export interface TopicGroup {
  key: string
  name: string
  description: string | null
  options: TopicMentorOption[]
}

/** trim + minúsculas + sem acento + espaços colapsados */
export function normalizeTopicName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
}

export function groupTopicsByName(topics: GroupableTopic[]): TopicGroup[] {
  const groups = new Map<string, TopicGroup>()

  for (const topic of topics) {
    const key = normalizeTopicName(topic.name)
    if (!key) continue

    let group = groups.get(key)
    if (!group) {
      group = {
        key,
        name: topic.name.trim(),
        description: topic.description ?? null,
        options: [],
      }
      groups.set(key, group)
    } else if (!group.description && topic.description) {
      group.description = topic.description
    }

    const mentorId = topic.mentorId ?? ""
    // Um mentor com o tema duplicado aparece uma vez só (primeira ocorrência).
    if (group.options.some((option) => option.mentorId === mentorId)) continue

    group.options.push({
      mentorId,
      topicId: topic.id,
      mentorName: topic.mentorName?.trim() || "Mentor",
      avatarUrl: topic.avatarUrl ?? null,
    })
  }

  return Array.from(groups.values())
}
