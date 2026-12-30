import { NextResponse } from "next/server"
import { and, count, desc, eq, gte, lte, notInArray } from "drizzle-orm"
import { alias } from "drizzle-orm/pg-core"
import { bookings, db, mentoringTopics, profiles } from "@/lib/db"
import { bookingAnswersSchema } from "@/lib/booking/answers-schema"
import { BookingRequestError, getMissingItems, saveBookingDraft } from "@/lib/booking/drafts"
import { SITE_URL } from "@/lib/site"
import {
  enforcePublicPostRateLimit,
  publicPostErrorResponse,
  readLimitedJson,
} from "@/lib/utils/public-post"

export const dynamic = "force-dynamic"

const COMPLETED_STATUSES = ["completed", "cancelled"] as const

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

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
// Cria um rascunho de solicitação. O que o tema pede (currículo, LinkedIn ou
// perguntas próprias) volta em `missing`, e o mentorado conclui o envio em `continue_url` (login de Minhas Mentorias).
// ---------------------------------------------------------------------------
export async function POST(request: Request) {
  try {
    await enforcePublicPostRateLimit(request, "public_bookings")
    const body = (await readLimitedJson(request)) as Record<string, unknown> | null
    const parsed = bookingAnswersSchema.safeParse({
      name: body?.name,
      email: body?.email,
      whatsapp: body?.whatsapp,
      day: body?.day,
      time: body?.time,
      topic: body?.topic,
      slotId: body?.slot_id,
      topicId: body?.topic_id,
      sessionDate: body?.session_date,
      isReturningMentee: body?.is_returning_mentee,
      originCategory: body?.origin_category,
      originDescription: body?.origin_description,
      mentorId: body?.mentor_id,
    })
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Dados invalidos" },
        { status: 400 },
      )
    }

    const draft = await saveBookingDraft(parsed.data, null)

    return NextResponse.json(
      {
        success: true,
        status: "draft",
        missing: await getMissingItems(draft),
        hold_until: draft.holdUntil?.toISOString() ?? null,
        continue_url: `${SITE_URL}/minhas-mentorias/solicitacao/${draft.id}`,
      },
      { status: 201 },
    )
  } catch (error) {
    if (error instanceof BookingRequestError) {
      return NextResponse.json({ error: error.message, code: error.code }, { status: error.status })
    }
    return publicPostErrorResponse(error, "[public/bookings]")
  }
}
