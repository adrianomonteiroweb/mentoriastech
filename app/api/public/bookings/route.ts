import { NextResponse } from "next/server"
import nodemailer from "nodemailer"
import { z } from "zod"
import { and, count, desc, eq, gte, inArray, lte, not, notInArray } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import { bookings, db, mentoringTopics, profiles } from "@/lib/db"
import { hasBookingConflict, normalizeBookingTime } from "@/lib/db/booking-conflicts"
import { ensureMenteeProfile } from "@/lib/db/mentees"
import { newBookingToMentorEmail } from "@/lib/email-templates"
import { getDefaultMentorId } from "@/lib/utils/auth"
import { optionalWhatsAppSchema } from "@/lib/whatsapp-schema"

export const dynamic = "force-dynamic"

const FALLBACK_EMAIL = process.env.MENTOR_EMAIL || "adrianomonteiroweb@gmail.com"

const COMPLETED_STATUSES = ["completed", "cancelled"] as const

const ORIGIN_LABELS = {
  linkedin: "LinkedIn",
  google: "Pesquisa no Google",
  ia: "IA (ChatGPT, Gemini, etc.)",
  palestra: "Palestra",
  indicacao: "Indicação",
  instagram: "Instagram",
  evento: "Evento",
} as const

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isPersistedId(id: string | undefined) {
  return Boolean(id && UUID_PATTERN.test(id))
}

// ---------------------------------------------------------------------------
// GET /api/public/bookings
// Retorna agendamentos não concluídos (status fora de completed/cancelled)
// ---------------------------------------------------------------------------
const mentorProfiles = alias(profiles, "mentor_profiles")

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)

    const mentorIdParam = searchParams.get("mentor_id")
    const statusParam = searchParams.get("status")
    const dateFrom = searchParams.get("date_from")
    const dateTo = searchParams.get("date_to")
    const page = Math.max(1, parseInt(searchParams.get("page") || "1"))
    const pageSize = Math.min(100, Math.max(1, parseInt(searchParams.get("page_size") || "50")))

    const filters = [notInArray(bookings.status, [...COMPLETED_STATUSES])]

    if (mentorIdParam && UUID_PATTERN.test(mentorIdParam)) {
      filters.push(eq(bookings.mentorId, mentorIdParam))
    }

    if (statusParam && !COMPLETED_STATUSES.includes(statusParam as typeof COMPLETED_STATUSES[number])) {
      const validStatuses = ["pending", "confirmed", "payment_pending", "paid", "scheduled"] as const
      if (validStatuses.includes(statusParam as typeof validStatuses[number])) {
        filters.push(eq(bookings.status, statusParam as string))
      }
    }

    if (dateFrom && /^\d{4}-\d{2}-\d{2}$/.test(dateFrom)) {
      filters.push(gte(bookings.sessionDate, dateFrom))
    }
    if (dateTo && /^\d{4}-\d{2}-\d{2}$/.test(dateTo)) {
      filters.push(lte(bookings.sessionDate, dateTo))
    }

    const where = and(...filters)

    const [rows, totalRows] = await Promise.all([
      db
        .select({
          id: bookings.id,
          status: bookings.status,
          bookingType: bookings.bookingType,
          sessionDate: bookings.sessionDate,
          startTime: bookings.startTime,
          notes: bookings.notes,
          googleMeetUrl: bookings.googleMeetUrl,
          createdAt: bookings.createdAt,
          topicId: mentoringTopics.id,
          topicName: mentoringTopics.name,
          menteeName: profiles.fullName,
          guestName: bookings.guestName,
          mentorId: bookings.mentorId,
          mentorName: mentorProfiles.fullName,
        })
        .from(bookings)
        .leftJoin(mentoringTopics, eq(bookings.topicId, mentoringTopics.id))
        .leftJoin(profiles, eq(bookings.menteeId, profiles.id))
        .leftJoin(mentorProfiles, eq(bookings.mentorId, mentorProfiles.id))
        .where(where)
        .orderBy(desc(bookings.createdAt))
        .limit(pageSize)
        .offset((page - 1) * pageSize),
      db.select({ value: count() }).from(bookings).where(where),
    ])

    return NextResponse.json({
      data: rows.map((r) => ({
        id: r.id,
        status: r.status,
        booking_type: r.bookingType,
        session_date: r.sessionDate,
        start_time: r.startTime,
        notes: r.notes,
        google_meet_url: r.googleMeetUrl,
        created_at: r.createdAt,
        topic: r.topicId ? { id: r.topicId, name: r.topicName } : null,
        mentee_name: r.menteeName || r.guestName || null,
        mentor: r.mentorId ? { id: r.mentorId, name: r.mentorName ?? null } : null,
      })),
      total: totalRows[0]?.value ?? 0,
      page,
      page_size: pageSize,
    })
  } catch (error) {
    console.error("[public/bookings] GET error:", error)
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }
}

// ---------------------------------------------------------------------------
// POST /api/public/bookings
// Cria um agendamento (status: pending, booking_type: free)
// ---------------------------------------------------------------------------
const postSchema = z.object({
  name: z.string().optional(),
  email: z.string().email("Email invalido"),
  whatsapp: optionalWhatsAppSchema,
  day: z.string().min(1, "Dia e obrigatorio"),
  time: z.string().min(1, "Horario e obrigatorio"),
  topic: z.string().min(1, "Tema e obrigatorio"),
  slot_id: z.string().optional(),
  topic_id: z.string().optional(),
  session_date: z.string().optional(),
  is_returning_mentee: z.boolean().optional(),
  origin_category: z.enum(["linkedin", "google", "ia", "palestra", "indicacao", "instagram", "evento"]).optional(),
  origin_description: z.string().max(500).optional(),
  mentor_id: z.string().uuid().optional(),
})

async function findReturningMentee(email: string) {
  const normalizedEmail = email.trim().toLowerCase()

  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.email, normalizedEmail))
    .limit(1)

  const [latestBooking] = await db
    .select({ guestName: bookings.guestName, guestWhatsapp: bookings.guestWhatsapp })
    .from(bookings)
    .where(eq(bookings.guestEmail, normalizedEmail))
    .orderBy(desc(bookings.createdAt))
    .limit(1)

  if (!profile && !latestBooking) return null

  return {
    profile,
    name:
      profile?.fullName?.trim() ||
      latestBooking?.guestName?.trim() ||
      normalizedEmail.split("@")[0] ||
      "Mentorado",
    whatsapp: profile?.whatsapp?.trim() || latestBooking?.guestWhatsapp?.trim() || "",
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const parsed = postSchema.safeParse(body)

    if (!parsed.success) {
      const firstError = parsed.error.errors[0]?.message || "Dados invalidos"
      return NextResponse.json({ error: firstError }, { status: 400 })
    }

    const data = parsed.data
    const mentorId = data.mentor_id || (await getDefaultMentorId())
    const isReturningMentee = data.is_returning_mentee === true
    const providedName = data.name?.trim() || ""
    const providedWhatsapp = data.whatsapp?.trim() || ""
    const originDescription = data.origin_description?.trim() || null
    const originNotes = isReturningMentee
      ? "Mentorado recorrente"
      : data.origin_category
        ? `Origem: ${ORIGIN_LABELS[data.origin_category]}${originDescription ? ` - ${originDescription}` : ""}`
        : null

    if (!isReturningMentee && !providedName) {
      return NextResponse.json({ error: "Nome e obrigatorio" }, { status: 400 })
    }

    if (!isReturningMentee && !providedWhatsapp) {
      return NextResponse.json({ error: "WhatsApp e obrigatorio" }, { status: 400 })
    }

    if (!isReturningMentee && !data.origin_category) {
      return NextResponse.json(
        { error: "Informe onde conheceu a mentoria" },
        { status: 400 },
      )
    }

    try {
      if (
        await hasBookingConflict({
          sessionDate: data.session_date,
          startTime: data.time,
          mentorId,
        })
      ) {
        return NextResponse.json(
          { error: "Este horario acabou de ficar indisponivel. Escolha outro horario." },
          { status: 409 },
        )
      }

      const returningMentee = isReturningMentee
        ? await findReturningMentee(data.email)
        : null

      if (isReturningMentee && !returningMentee) {
        return NextResponse.json(
          { error: "Nao encontramos mentoria anterior para este email." },
          { status: 404 },
        )
      }

      const guestName = isReturningMentee ? returningMentee!.name : providedName
      const guestWhatsapp = isReturningMentee ? returningMentee!.whatsapp : providedWhatsapp

      const mentee =
        isReturningMentee && returningMentee?.profile
          ? returningMentee.profile
          : await ensureMenteeProfile({
              email: data.email,
              fullName: guestName,
              whatsapp: guestWhatsapp || null,
              originCategory: data.origin_category || null,
              originDescription,
              updateOriginIfMissing: Boolean(data.origin_category),
            })

      if (isPersistedId(data.topic_id)) {
        await db.delete(bookings).where(
          and(
            eq(bookings.menteeId, mentee.id),
            eq(bookings.topicId, data.topic_id!),
            not(inArray(bookings.status, ["completed", "cancelled"])),
          ),
        )
      }

      const bookingData: typeof bookings.$inferInsert = {
        mentorId,
        menteeId: mentee.id,
        guestName,
        guestEmail: data.email.trim().toLowerCase(),
        guestWhatsapp,
        bookingType: "free",
        status: "pending",
        notes: [
          `Tema: ${data.topic}`,
          `Dia: ${data.day}`,
          `Horario: ${data.time}`,
          originNotes,
        ]
          .filter(Boolean)
          .join(" | "),
      }

      if (data.origin_category) {
        bookingData.originCategory = data.origin_category
        bookingData.originDescription = originDescription
      }

      if (isPersistedId(data.slot_id)) {
        bookingData.slotId = data.slot_id
      }

      if (isPersistedId(data.topic_id)) {
        bookingData.topicId = data.topic_id
      }

      if (data.session_date) {
        bookingData.sessionDate = data.session_date
      }

      if (data.time) {
        bookingData.startTime = normalizeBookingTime(data.time)
      }

      await db.insert(bookings).values(bookingData)
    } catch (dbError) {
      console.error("[public/bookings] Insert error:", dbError)
      return NextResponse.json(
        { error: "Erro ao salvar solicitacao de mentoria" },
        { status: 500 },
      )
    }

    try {
      const smtpHost = process.env.SMTP_HOST
      const smtpPort = Number(process.env.SMTP_PORT || "587")
      const smtpUser = process.env.SMTP_USER
      const smtpPass = process.env.SMTP_PASS

      if (smtpHost && smtpUser && smtpPass) {
        const [mentorProfile] = await db
          .select({ email: profiles.email, fullName: profiles.fullName })
          .from(profiles)
          .where(eq(profiles.id, mentorId))
          .limit(1)

        const mentorEmail = mentorProfile?.email || FALLBACK_EMAIL
        const mentorName = mentorProfile?.fullName || "Mentor"

        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port: smtpPort,
          secure: smtpPort === 465,
          auth: { user: smtpUser, pass: smtpPass },
          tls: { rejectUnauthorized: false },
        })

        const { subject, html } = newBookingToMentorEmail({
          name: data.name?.trim() || data.email,
          email: data.email,
          whatsapp: data.whatsapp?.trim() || undefined,
          topic: data.topic,
          day: data.day,
          time: data.time,
          bookingType: "free",
          notes: originNotes || undefined,
          sessionDate: data.session_date,
        })

        await transporter.sendMail({
          from: `"Mentoria - ${mentorName}" <${smtpUser}>`,
          to: mentorEmail,
          subject,
          html,
          replyTo: data.email,
        })
      }
    } catch (emailError) {
      console.error("[public/bookings] Email error (non-blocking):", emailError)
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error("[public/bookings] POST error:", error)
    return NextResponse.json({ error: "Erro ao processar solicitacao" }, { status: 500 })
  }
}
