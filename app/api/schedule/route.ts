import { NextResponse } from "next/server"
import { and, asc, eq, gte, inArray, lte } from "drizzle-orm"
import { bookings, db, mentoringSlotExceptions, mentoringSlots, profiles } from "@/lib/db"
import { readBookingDraftToken } from "@/lib/auth/booking-draft-token"
import { isDateBlocked, listBlockedPeriods } from "@/lib/db/blocked-periods"
import { listDraftHolds } from "@/lib/db/booking-conflicts"
import { listOfferedTopics } from "@/lib/db/topics"
import { expandRRuleDates } from "@/lib/rrule-utils"

const DAY_NAMES = [
  "Domingo",
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
]

function normalizeTime(time: string | null | undefined) {
  if (!time) return ""
  return time.length === 5 ? `${time}:00` : time
}

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const mentorId = searchParams.get("mentorId")

    const slotFilters = [eq(mentoringSlots.isActive, true)]
    if (mentorId) slotFilters.push(eq(mentoringSlots.mentorId, mentorId))

    const [slots, topics] = await Promise.all([
      db
        .select()
        .from(mentoringSlots)
        .where(and(...slotFilters))
        .orderBy(asc(mentoringSlots.startTime)),
      listOfferedTopics(mentorId),
    ])

    const SCHEDULE_WEEKS = 16

    const now = new Date()
    const currentDay = now.getDay()

    const monday = new Date(now)
    monday.setDate(now.getDate() - ((currentDay + 6) % 7))
    monday.setHours(0, 0, 0, 0)

    const sunday = new Date(monday)
    sunday.setDate(monday.getDate() + 6)
    sunday.setHours(23, 59, 59, 999)

    const horizonOut = new Date(monday)
    horizonOut.setDate(monday.getDate() + SCHEDULE_WEEKS * 7 - 1)
    horizonOut.setHours(23, 59, 59, 999)

    const mondayStr = monday.toISOString().split("T")[0]
    const sundayStr = sunday.toISOString().split("T")[0]
    const horizonStr = horizonOut.toISOString().split("T")[0]

    const slotIds = slots.map((s) => s.id)
    const exceptionRows = slotIds.length
      ? await db
          .select({ slotId: mentoringSlotExceptions.slotId, blockedDate: mentoringSlotExceptions.blockedDate })
          .from(mentoringSlotExceptions)
          .where(
            and(
              inArray(mentoringSlotExceptions.slotId, slotIds),
              gte(mentoringSlotExceptions.blockedDate, mondayStr),
              lte(mentoringSlotExceptions.blockedDate, horizonStr),
            ),
          )
      : []

    const blockedDates = new Set(exceptionRows.map((e) => `${e.slotId}::${e.blockedDate}`))

    // Dias inteiros bloqueados pelo mentor, em todos os horários dele.
    const blockedPeriods = await listBlockedPeriods({ mentorId, from: mondayStr, to: horizonStr })

    const bookingRows = await db
      .select({
        id: bookings.id,
        mentorId: bookings.mentorId,
        menteeId: bookings.menteeId,
        guestName: bookings.guestName,
        topicId: bookings.topicId,
        sessionDate: bookings.sessionDate,
        startTime: bookings.startTime,
        status: bookings.status,
      })
      .from(bookings)
      .where(
        and(
          ...(mentorId ? [eq(bookings.mentorId, mentorId)] : []),
          gte(bookings.sessionDate, mondayStr),
          lte(bookings.sessionDate, horizonStr),
          inArray(bookings.status, ["pending", "confirmed", "payment_pending", "paid", "scheduled"]),
        ),
      )

    // Rascunhos reservam o horário por 24h; o dono do rascunho ainda vê o seu.
    const holds = await listDraftHolds(mondayStr, await readBookingDraftToken(request))

    const topicNames = Object.fromEntries(topics.map((topic) => [topic.id, topic.name]))
    const menteeIds = Array.from(
      new Set(bookingRows.map((booking) => booking.menteeId).filter(Boolean)),
    ) as string[]

    const menteeProfiles = menteeIds.length
      ? await db
          .select()
          .from(profiles)
          .where(inArray(profiles.id, menteeIds))
      : []

    const menteeNames = Object.fromEntries(
      menteeProfiles.map((profile) => [
        profile.id,
        profile.fullName?.split(" ")[0] || "Mentorado",
      ]),
    )

    // Cada mentor tem sua agenda: um booking só ocupa o slot do próprio mentor
    // (bookings legados sem mentor continuam bloqueando qualquer slot no horário).
    function getSlotBookings(dateStr: string, startTime: string, slotMentorId: string) {
      const normalizedStartTime = normalizeTime(startTime)

      const held = holds
        .filter(
          (hold) =>
            hold.sessionDate === dateStr &&
            normalizeTime(hold.startTime) === normalizedStartTime &&
            hold.mentorId === slotMentorId,
        )
        .map((hold) => ({
          id: `hold-${hold.mentorId}-${dateStr}-${normalizedStartTime}`,
          topic: "Horário reservado",
          firstName: "Reserva temporária",
          status: "pending" as const,
        }))

      const booked = bookingRows
        .filter(
          (booking) =>
            booking.sessionDate === dateStr &&
            normalizeTime(booking.startTime) === normalizedStartTime &&
            (!booking.mentorId || booking.mentorId === slotMentorId),
        )
        .map((booking) => ({
          id: booking.id,
          topic: booking.topicId ? topicNames[booking.topicId] || "Tema livre" : "Tema livre",
          firstName: booking.menteeId
            ? menteeNames[booking.menteeId] || "Mentorado"
            : booking.guestName?.split(" ")[0] || "Visitante",
          status: booking.status,
        }))

      return [...booked, ...held]
    }

    const freeSlots = slots.filter((slot) => !slot.rrule && slot.dayOfWeek !== null)
    const paidSlots = slots.filter((slot) => slot.rrule)

    type ScheduleEntry = {
      id: string
      slotId: string
      dayOfWeek: number
      dayName: string
      startTime: string
      slotType: typeof slots[number]["slotType"]
      date: string
      bookings: ReturnType<typeof getSlotBookings>
      isAvailable: boolean
      mentorId: string
    }

    const freeSchedule: ScheduleEntry[] = []
    for (const slot of freeSlots) {
      const daysToAdd = (slot.dayOfWeek! - 1 + 7) % 7
      const startTime = slot.startTime.substring(0, 5)

      for (let week = 0; week < SCHEDULE_WEEKS; week++) {
        const slotDate = new Date(monday)
        slotDate.setDate(monday.getDate() + daysToAdd + week * 7)
        const slotDateStr = slotDate.toISOString().split("T")[0]
        const slotBookings = getSlotBookings(slotDateStr, slot.startTime, slot.mentorId)

        if (blockedDates.has(`${slot.id}::${slotDateStr}`)) continue
        if (isDateBlocked(blockedPeriods, slot.mentorId, slotDateStr)) continue

        freeSchedule.push({
          id: `${slot.id}_${slotDateStr}`,
          slotId: slot.id,
          dayOfWeek: slot.dayOfWeek!,
          dayName: DAY_NAMES[slot.dayOfWeek!],
          startTime,
          slotType: slot.slotType,
          date: slotDateStr,
          bookings: slotBookings,
          isAvailable: slotBookings.length === 0,
          mentorId: slot.mentorId,
        })
      }
    }

    const paidSchedule: ScheduleEntry[] = []
    for (const slot of paidSlots) {
      if (!slot.rrule || !slot.recurrenceStart) continue

      const dates = expandRRuleDates(
        slot.rrule,
        slot.recurrenceStart,
        slot.recurrenceEnd,
        now,
        horizonOut,
      )

      for (const dateStr of dates) {
        if (blockedDates.has(`${slot.id}::${dateStr}`)) continue
        if (isDateBlocked(blockedPeriods, slot.mentorId, dateStr)) continue

        const dayOfWeek = new Date(dateStr + "T12:00:00").getDay()
        const startTime = slot.startTime.substring(0, 5)
        const slotBookings = getSlotBookings(dateStr, slot.startTime, slot.mentorId)

        paidSchedule.push({
          id: `${slot.id}_${dateStr}`,
          slotId: slot.id,
          dayOfWeek,
          dayName: DAY_NAMES[dayOfWeek],
          startTime,
          slotType: slot.slotType,
          date: dateStr,
          bookings: slotBookings,
          isAvailable: slotBookings.length === 0,
          mentorId: slot.mentorId,
        })
      }
    }

    const schedule = [...freeSchedule, ...paidSchedule]
      .sort((a, b) => {
        const dateCompare = a.date.localeCompare(b.date)
        return dateCompare !== 0 ? dateCompare : a.startTime.localeCompare(b.startTime)
      })
      .filter((slot) => `${slot.date}T${slot.startTime}:00` > now.toISOString())

    return NextResponse.json({
      schedule,
      topics: topics.map((topic) => ({
        id: topic.id,
        name: topic.name,
        category: topic.category,
        description: topic.description,
      })),
      weekStart: mondayStr,
      weekEnd: sundayStr,
    })
  } catch (error) {
    console.error("[schedule] Error:", error)
    return NextResponse.json(
      { error: "Erro ao carregar agenda" },
      { status: 500 },
    )
  }
}
