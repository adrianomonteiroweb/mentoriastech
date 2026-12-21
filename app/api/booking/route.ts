import { NextResponse } from "next/server"
import nodemailer from "nodemailer"
import { eq } from "drizzle-orm"
import { db, profiles } from "@/lib/db"
import { readBookingDraftToken } from "@/lib/auth/booking-draft-token"
import { getBookingDraft, submitBookingDraft } from "@/lib/booking/drafts"
import { bookingErrorResponse } from "@/lib/booking/error-response"
import { getStageLabel } from "@/lib/booking/topic-catalog"
import { newBookingToMentorEmail } from "@/lib/email-templates"

const FALLBACK_EMAIL = process.env.MENTOR_EMAIL || "adrianomonteiroweb@gmail.com"

type Draft = NonNullable<Awaited<ReturnType<typeof getBookingDraft>>>
type Submission = Awaited<ReturnType<typeof submitBookingDraft>>

async function notifyMentor(draft: Draft, { mentorId, contact, originNotes }: Submission) {
  const smtpHost = process.env.SMTP_HOST
  const smtpPort = Number(process.env.SMTP_PORT || "587")
  const smtpUser = process.env.SMTP_USER
  const smtpPass = process.env.SMTP_PASS

  if (!smtpHost || !smtpUser || !smtpPass) {
    console.warn("[booking] SMTP not configured; email notification skipped")
    return
  }

  const [mentorProfile] = await db
    .select({ email: profiles.email, fullName: profiles.fullName })
    .from(profiles)
    .where(eq(profiles.id, mentorId))
    .limit(1)

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    auth: { user: smtpUser, pass: smtpPass },
    tls: { rejectUnauthorized: false },
  })

  const { answers } = draft
  const { subject, html } = newBookingToMentorEmail({
    name: contact.name,
    email: draft.email,
    whatsapp: contact.whatsapp || undefined,
    topic: answers.topic,
    day: answers.day,
    time: answers.time,
    bookingType: "free",
    notes: originNotes || undefined,
    sessionDate: answers.sessionDate,
    stage: getStageLabel(answers.menteeStage) || undefined,
    goal: answers.menteeGoal || undefined,
  })

  await transporter.sendMail({
    from: `"Mentoria - ${mentorProfile?.fullName || "Mentor"}" <${smtpUser}>`,
    to: mentorProfile?.email || FALLBACK_EMAIL,
    subject,
    html,
    replyTo: draft.email,
  })
}

/** Envio final: transforma o rascunho do token em uma solicitação ao mentor. */
export async function POST(request: Request) {
  try {
    const draftId = await readBookingDraftToken(request)
    const draft = draftId ? await getBookingDraft(draftId) : null
    if (!draft) {
      return NextResponse.json(
        { error: "Este rascunho expirou ou já foi enviado. Confira em Minhas Mentorias." },
        { status: 401 },
      )
    }

    const submission = await submitBookingDraft(draft)

    try {
      await notifyMentor(draft, submission)
    } catch (emailError) {
      console.error("[booking] Email error (non-blocking):", emailError)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    return bookingErrorResponse(error, "[booking]")
  }
}
