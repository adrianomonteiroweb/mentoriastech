import type { EventStatus } from "@/lib/groups/event-status"
import type { EventPlace } from "@/lib/groups/place-format"
import type { GroupStatus } from "@/lib/groups/status"

export interface ResponsibleOption {
  id: string
  name: string
}

/** Evento como a API do painel devolve. */
export interface AdminEvent {
  id: string
  title: string
  description: string
  format: "online" | "in_person"
  starts_at: string
  date: string
  time: string
  duration_minutes: number
  min_participants: number
  max_participants: number
  checkin_closes_at: string
  place: EventPlace | null
  meeting_url: string
  is_finalized: boolean
  status: EventStatus
  checkins: { profile_id: string; name: string }[]
}

export interface AdminPlace extends EventPlace {
  isArchived: boolean
  isUsed: boolean
}

export const GROUP_STATUS_LABELS: Record<GroupStatus, string> = {
  draft: "Rascunho",
  open: "Aberto",
  closed: "Fechado",
  archived: "Arquivado",
}

/** Chama a API do painel e lança a mensagem de erro pronta para exibir. */
export async function requestJson<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const json = await res.json().catch(() => null)
  if (!res.ok) throw new Error(json?.error || "Não foi possível concluir. Tente novamente.")
  return json as T
}
