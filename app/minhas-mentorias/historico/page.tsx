import { redirect } from "next/navigation"
import { eq } from "drizzle-orm"
import type { DraftRequest } from "@/components/minhas-mentorias/draft-request-card"
import { MentoriasHistory } from "@/components/minhas-mentorias/mentorias-history"
import { signBookingDraftToken } from "@/lib/auth/booking-draft-token"
import { getLatestDraftByEmail, getMissingMaterials } from "@/lib/booking/drafts"
import { getRequestLimit, requestLimitMessage } from "@/lib/booking/request-limit"
import { db, profiles } from "@/lib/db"
import { getAllMenteeBookingsByEmail } from "@/lib/db/mentee-bookings"
import { BRAZIL_TIMEZONE } from "@/lib/timezone"
import { getMenteeAccessSession } from "@/lib/utils/mentee-access"

export const dynamic = "force-dynamic"

async function loadDraft(email: string): Promise<DraftRequest | null> {
  const draft = await getLatestDraftByEmail(email)
  if (!draft) return null

  const [, month, day] = draft.sessionDate?.split("-") ?? []
  const held = draft.holdUntil && draft.holdUntil > new Date() ? draft.holdUntil : null
  return {
    id: draft.id,
    token: await signBookingDraftToken(draft.id),
    topicName: draft.answers.topic,
    scheduleLabel: draft.sessionDate
      ? `${day}/${month} às ${draft.answers.time.slice(0, 5)}`
      : null,
    holdLabel: held
      ? new Intl.DateTimeFormat("pt-BR", {
          timeZone: BRAZIL_TIMEZONE,
          day: "2-digit",
          month: "2-digit",
          hour: "2-digit",
          minute: "2-digit",
        })
          .format(held)
          .replace(",", " às")
      : null,
    missing: getMissingMaterials(draft),
  }
}

async function loadLimitMessage(email: string): Promise<string> {
  const [profile] = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.email, email))
    .limit(1)
  return profile ? requestLimitMessage(await getRequestLimit(profile.id)) : ""
}

export default async function HistoricoPage() {
  const session = await getMenteeAccessSession()

  if (!session) {
    redirect("/minhas-mentorias")
  }

  const email = session.email.trim().toLowerCase()
  const [bookings, draft, limitMessage] = await Promise.all([
    getAllMenteeBookingsByEmail(session.email),
    loadDraft(email),
    loadLimitMessage(email),
  ])

  return (
    <MentoriasHistory
      email={session.email}
      bookings={bookings}
      draft={draft}
      limitMessage={limitMessage}
    />
  )
}
