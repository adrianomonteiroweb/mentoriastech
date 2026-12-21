import type { Booking } from "@/lib/types/database"

/** Etiqueta de registro do Acompanhamento, configurável por mentor. */
export interface NoteTag {
  id: string
  label: string
}

export const DEFAULT_NOTE_TAGS: NoteTag[] = [
  { id: "duvida", label: "Dúvida" },
  { id: "ponto-forte", label: "Ponto forte" },
  { id: "a-desenvolver", label: "A desenvolver" },
  { id: "anotacao", label: "Anotação" },
]

export const MAX_NOTE_LENGTH = 5000

type LegacyNoteField =
  | "topics_discussed"
  | "mentee_strengths"
  | "mentee_growth_areas"
  | "admin_notes"

/** Campos do antigo "Concluir mentoria", exibidos como registros. */
export const LEGACY_NOTE_FIELDS: { field: LegacyNoteField; tagLabel: string }[] = [
  { field: "topics_discussed", tagLabel: "Dúvidas e temas" },
  { field: "mentee_strengths", tagLabel: "Pontos positivos" },
  { field: "mentee_growth_areas", tagLabel: "A desenvolver" },
  { field: "admin_notes", tagLabel: "Anotações do mentor" },
]

export interface FollowUpNote {
  id: string
  tagId: string | null
  tagLabel: string
  content: string
  isPrivate: boolean
  /** Só quem escreveu pode torná-lo privado */
  isMine: boolean
  /** Registro antigo, guardado nos campos da própria mentoria: só leitura aqui */
  isLegacy: boolean
}

export function toLegacyNotes(
  booking: Pick<Booking, "id" | LegacyNoteField>,
): FollowUpNote[] {
  return LEGACY_NOTE_FIELDS.flatMap(({ field, tagLabel }) => {
    const content = booking[field]?.trim()
    return content
      ? [
          {
            id: `${booking.id}:${field}`,
            tagId: null,
            tagLabel,
            content,
            isPrivate: false,
            isMine: false,
            isLegacy: true,
          },
        ]
      : []
  })
}
