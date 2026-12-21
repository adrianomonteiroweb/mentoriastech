import type { FollowUpNote, NoteTag } from "@/lib/follow-up/config"
import type {
  BookingTaskItemType,
  BookingWithRelations,
  MentorshipChecklistSnapshotItem,
} from "@/lib/types/database"

export type TaskAssignee = "mentee" | "mentor"

export interface FollowUpTask {
  id: string
  bookingId: string
  title: string
  completed: boolean
  assignee: TaskAssignee
  /** Data da sessão em que foi criada */
  sessionDate: string | null
  items: {
    id: string
    type: BookingTaskItemType
    title: string | null
    content: string | null
    fileUrl: string | null
    fileName: string | null
    fileSizeBytes: number | null
    mimeType: string | null
    durationSeconds: number | null
  }[]
}

export interface FollowUpAttachment {
  id: string
  type: "file" | "note" | "audio"
  title: string
  content: string | null
  fileUrl: string | null
}

export interface FollowUpSession {
  id: string
  sessionDate: string | null
  topicName: string | null
  notes: FollowUpNote[]
  attachments: FollowUpAttachment[]
}

/** Resposta de GET /api/admin/bookings/[id]/follow-up. */
export interface FollowUpData {
  booking: BookingWithRelations
  noteTags: NoteTag[]
  checklist: MentorshipChecklistSnapshotItem[]
  notes: FollowUpNote[]
  /** Tarefas desta sessão e pendências das outras */
  tasks: FollowUpTask[]
  /** Outras sessões com o mentorado, da mais recente para a mais antiga */
  otherSessions: FollowUpSession[]
}
