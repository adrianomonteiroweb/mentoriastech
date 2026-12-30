export type TopicExtraType = "text" | "textarea" | "link" | "select" | "file"

export interface TopicExtra {
  id: string
  label: string
  type: TopicExtraType
  placeholder?: string
  /** Default true */
  required?: boolean
  /** Required when type === "select" */
  options?: string[]
  /** For type === "file", e.g. ".pdf,application/pdf" */
  accept?: string
  /** For type === "file"; default 4 */
  maxSizeMb?: number
}

export function isTopicExtraRequired(extra: TopicExtra): boolean {
  return extra.required !== false
}

/** Campos obrigatórios do tema que ainda não têm resposta. */
export function getMissingExtras(
  extras: TopicExtra[],
  values: Record<string, string> | null | undefined,
): TopicExtra[] {
  return extras.filter((extra) => isTopicExtraRequired(extra) && !values?.[extra.id]?.trim())
}

/** Runtime validation: extras must be an array of objects with at minimum id, label, type. */
export function parseTopicExtras(raw: unknown): TopicExtra[] {
  if (!Array.isArray(raw)) return []
  return raw.filter(
    (item): item is TopicExtra =>
      typeof item === "object" &&
      item !== null &&
      typeof (item as TopicExtra).id === "string" &&
      typeof (item as TopicExtra).label === "string" &&
      ["text", "textarea", "link", "select", "file"].includes((item as TopicExtra).type),
  )
}
