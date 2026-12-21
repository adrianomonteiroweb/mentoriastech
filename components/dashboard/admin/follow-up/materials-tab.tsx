"use client"

import { FileText, Mic, StickyNote } from "lucide-react"
import { BookingAttachments } from "@/components/dashboard/admin/booking-attachments"
import { BookingTranscription } from "@/components/dashboard/admin/booking-transcription"
import type { FollowUpAttachment, FollowUpData } from "@/lib/follow-up/types"
import { formatSessionDate } from "./use-follow-up"

const ICONS = { file: FileText, note: StickyNote, audio: Mic }

function PastAttachment({ attachment }: { attachment: FollowUpAttachment }) {
  const Icon = ICONS[attachment.type]
  const title = (
    <>
      <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
      <span className="min-w-0 truncate">{attachment.title}</span>
    </>
  )

  return (
    <li className="rounded-lg border border-border bg-card text-sm">
      {attachment.fileUrl ? (
        <a
          href={attachment.fileUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-11 items-center gap-2 px-3 text-primary hover:underline"
        >
          {title}
        </a>
      ) : (
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 px-3">{title}</summary>
          <p className="whitespace-pre-line break-words px-3 pb-3">{attachment.content}</p>
        </details>
      )}
    </li>
  )
}

export function MaterialsTab({ data }: { data: FollowUpData }) {
  const { booking } = data
  const pastSessions = data.otherSessions.filter((session) => session.attachments.length > 0)

  return (
    <div className="grid gap-5">
      <BookingAttachments bookingId={booking.id} />
      <BookingTranscription
        bookingId={booking.id}
        initialStatus={booking.ai_transcript_status}
        initialSummary={booking.ai_summary}
        initialTranscript={booking.ai_transcript}
      />
      {pastSessions.map((session) => (
        <section key={session.id} className="grid gap-2">
          <h3 className="text-sm font-semibold text-muted-foreground">
            {[formatSessionDate(session.sessionDate), session.topicName].filter(Boolean).join(" · ")}
          </h3>
          <ul className="grid gap-2">
            {session.attachments.map((attachment) => (
              <PastAttachment key={attachment.id} attachment={attachment} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
