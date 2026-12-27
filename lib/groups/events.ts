import { randomUUID } from "crypto"
import { after } from "next/server"
import { and, eq, gt, isNull, lte, sql } from "drizzle-orm"
import { communityGroups, db, groupEvents, type GroupEvent } from "@/lib/db"
import { holidayFallsOn, listHolidays } from "@/lib/db/holidays"
import { deleteCalendarEvent } from "@/lib/google-calendar"
import { GroupError } from "@/lib/groups/errors"
import { listEventRecipients, notifyEventChanged, notifyEventResult, prepareEventResult } from "@/lib/groups/event-notifications"
import { approvedCheckins } from "@/lib/groups/event-queries"
import {
  getCheckinWindow, HOUR_MS, CHECKIN_CLOSES_HOURS, MINUTE_MS, toEventDateAndTime, toEventInstant, weeklyDates,
} from "@/lib/groups/event-time"
import { assertActivePlace } from "@/lib/groups/places"
import { eventSchema, type EventInput } from "@/lib/groups/schemas"
import { settleEvents } from "@/lib/groups/settle-events"

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
export const isUuid = (value: string) => UUID.test(value)

/** Evento atualizado, com o que já venceu concluído. */
export async function loadEvent(eventId: string, groupId?: string): Promise<GroupEvent> {
  if (isUuid(eventId)) {
    await settleEvents({ eventId })
    const [event] = await db.select().from(groupEvents).where(eq(groupEvents.id, eventId)).limit(1)
    if (event && (groupId === undefined || event.groupId === groupId)) return event
  }
  throw new GroupError("Evento não encontrado", 404)
}

function parseEvent(input: unknown): EventInput {
  const parsed = eventSchema.safeParse(input)
  if (!parsed.success) throw new GroupError(parsed.error.issues[0]?.message ?? "Dados inválidos", 400)
  return parsed.data
}

function getSchedule(date: string, time: string) {
  const now = new Date()
  const startsAt = toEventInstant(date, time)
  if (startsAt.getTime() - now.getTime() <= CHECKIN_CLOSES_HOURS * HOUR_MS) {
    throw new GroupError("O evento precisa começar daqui a mais de 1 hora, para dar tempo do check-in.", 400)
  }
  return { startsAt, ...getCheckinWindow(startsAt, now) }
}

function toColumns(input: EventInput) {
  const isOnline = input.format === "online"
  return {
    title: input.title,
    description: input.description,
    format: input.format,
    durationMinutes: input.duration_minutes,
    minParticipants: input.min_participants,
    maxParticipants: input.max_participants,
    placeId: isOnline ? null : input.place_id,
    meetingUrl: isOnline ? input.meeting_url : null,
  }
}

/** Cria o evento e as repetições semanais. Cada data é um evento independente. */
export async function createEvents(groupId: string, values: unknown, repeatWeeks: number) {
  // O link da reunião só existe depois do check-in.
  const input = { ...parseEvent(values), meeting_url: null }
  const [group] = await db
    .select({ status: communityGroups.status })
    .from(communityGroups)
    .where(eq(communityGroups.id, groupId))
    .limit(1)
  if (!group) throw new GroupError("Grupo não encontrado", 404)
  if (group.status === "archived") throw new GroupError("Este grupo está arquivado.", 409)

  const columns = toColumns(input)
  if (columns.placeId) await assertActivePlace(columns.placeId)

  getSchedule(input.date, input.time)
  const holidays = repeatWeeks > 1 ? await listHolidays() : []
  const { dates, skipped } = weeklyDates(input.date, repeatWeeks, (date) =>
    holidays.some((holiday) => holidayFallsOn(holiday, date)),
  )
  const seriesId = dates.length > 1 ? randomUUID() : null
  const created = await db
    .insert(groupEvents)
    .values(
      dates.map((date) => ({
        ...columns,
        ...getSchedule(date, input.time),
        groupId,
        seriesId,
      })),
    )
    .returning({ id: groupEvents.id })
  return { ids: created.map((event) => event.id), skippedHolidays: skipped }
}

/**
 * Altera só os campos enviados. Mudar data, horário ou modalidade zera os
 * check-ins e reinicia a janela. Depois do encerramento, só textos e local.
 */
export async function updateEvent(event: GroupEvent, changes: Partial<EventInput>) {
  if (event.cancelledAt) throw new GroupError("Este evento foi cancelado.", 409)

  const current = toEventDateAndTime(event.startsAt)
  const input = parseEvent({
    title: event.title,
    description: event.description,
    format: event.format,
    ...current,
    duration_minutes: event.durationMinutes,
    min_participants: event.minParticipants,
    max_participants: event.maxParticipants,
    place_id: event.placeId,
    meeting_url: event.meetingUrl,
    ...changes,
  })
  const columns = toColumns(input)
  const isMoved =
    input.date !== current.date || input.time !== current.time || input.format !== event.format

  if (event.finalizedAt) {
    const isLocked =
      isMoved ||
      columns.durationMinutes !== event.durationMinutes ||
      columns.minParticipants !== event.minParticipants ||
      columns.maxParticipants !== event.maxParticipants
    if (isLocked) {
      throw new GroupError(
        "O check-in já encerrou. Para mudar data, modalidade ou limites, cancele e crie outro evento.",
        409,
      )
    }
  } else {
    columns.meetingUrl = null
  }

  const recipients = await listEventRecipients(event.id)
  if (!isMoved && columns.maxParticipants < recipients.length) {
    throw new GroupError(
      `Já há ${recipients.length} check-ins. O máximo não pode ser menor.`,
      400,
    )
  }

  if (columns.placeId && columns.placeId !== event.placeId) await assertActivePlace(columns.placeId)
  // Mudar data ou modalidade zera os check-ins, então o local pode voltar a ficar em aberto.
  const losesPlace = !isMoved && event.placeId !== null && columns.placeId === null
  if (losesPlace && (event.finalizedAt || recipients.length > 0)) {
    throw new GroupError("Já há check-ins neste evento. Troque o local em vez de deixar a definir.", 409)
  }

  const unchangedState = event.finalizedAt
    ? sql`group_events.finalized_at is not null`
    : sql`group_events.finalized_at is null and group_events.checkin_closes_at > now()`
  // A trava vem antes: um check-in simultâneo é visto na contagem do update.
  const [, [updated]] = await db.batch([
    db.select({ id: groupEvents.id }).from(groupEvents).where(eq(groupEvents.id, event.id)).for("update"),
    db
      .update(groupEvents)
      .set({
        ...columns,
        ...(isMoved ? getSchedule(input.date, input.time) : {}),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(groupEvents.id, event.id),
          isNull(groupEvents.cancelledAt),
          unchangedState,
          losesPlace ? sql`${approvedCheckins} = 0` : undefined,
        ),
      )
      .returning(),
  ])
  if (!updated) throw new GroupError("Este evento acabou de mudar. Recarregue a página.", 409)

  if (isMoved) {
    await db.execute(sql`delete from group_event_checkins where event_id = ${event.id}::uuid`)
  }

  const isPlaceChanged =
    updated.placeId !== event.placeId ||
    (event.meetingUrl !== null && updated.meetingUrl !== event.meetingUrl)
  if (isMoved || isPlaceChanged) after(() => notifyEventChanged(updated, recipients, isMoved))
  // Link preenchido agora pode liberar o aviso de confirmação.
  await settleEvents({ eventId: event.id })
}

function assertPlaceDefined(event: GroupEvent) {
  if (event.format === "in_person" && !event.placeId && !event.cancelledAt && !event.finalizedAt) {
    throw new GroupError("Defina o local do evento para liberar o check-in.", 409)
  }
}

export async function openCheckin(event: GroupEvent) {
  assertPlaceDefined(event)
  const [opened] = await db
    .update(groupEvents)
    .set({ checkinOpensAt: sql`least(${groupEvents.checkinOpensAt}, now())`, updatedAt: new Date() })
    .where(
      and(
        eq(groupEvents.id, event.id),
        isNull(groupEvents.cancelledAt),
        isNull(groupEvents.finalizedAt),
        gt(groupEvents.checkinClosesAt, sql`now()`),
      ),
    )
    .returning({ id: groupEvents.id })
  if (!opened) throw new GroupError("O check-in deste evento já foi encerrado.", 409)
}

/** Encerra agora: confirma ou cancela, cria a reunião e avisa. */
export async function closeCheckin(event: GroupEvent) {
  assertPlaceDefined(event)
  const [closed] = await db
    .update(groupEvents)
    .set({ checkinClosesAt: sql`now()`, updatedAt: new Date() })
    .where(
      and(
        eq(groupEvents.id, event.id),
        isNull(groupEvents.cancelledAt),
        isNull(groupEvents.finalizedAt),
        lte(groupEvents.checkinOpensAt, sql`now()`),
        gt(groupEvents.checkinClosesAt, sql`now()`),
      ),
    )
    .returning({ id: groupEvents.id })
  if (!closed) {
    throw new GroupError(
      event.finalizedAt || event.cancelledAt
        ? "O check-in deste evento já foi encerrado."
        : "O check-in ainda não abriu. Abra o check-in ou cancele o evento.",
      409,
    )
  }
  await settleEvents({ eventId: event.id })
}

function hasEnded(event: GroupEvent) {
  return event.startsAt.getTime() + event.durationMinutes * MINUTE_MS <= Date.now()
}

async function removeFromCalendar(event: GroupEvent) {
  if (!event.calendarEventId || !event.calendarOwnerId) return
  await deleteCalendarEvent({ mentorId: event.calendarOwnerId, eventId: event.calendarEventId })
}

export async function cancelEvent(event: GroupEvent, reason: string) {
  if (hasEnded(event)) throw new GroupError("Este evento já aconteceu.", 409)
  const [cancelled] = await db
    .update(groupEvents)
    .set({
      cancelledAt: new Date(),
      cancelReason: reason,
      notifiedAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(groupEvents.id, event.id), isNull(groupEvents.cancelledAt)))
    .returning()
  if (!cancelled) throw new GroupError("Este evento já foi cancelado.", 409)
  after(async () => {
    await notifyEventResult(cancelled)
    await removeFromCalendar(cancelled)
  })
}

/** Libera uma nova tentativa de criar a reunião, sem esperar o intervalo. */
export async function retryMeeting(event: GroupEvent) {
  await db
    .update(groupEvents)
    .set({ meetingClaimedAt: null })
    .where(and(eq(groupEvents.id, event.id), isNull(groupEvents.meetingUrl)))
  await settleEvents({ eventId: event.id })
  const [current] = await db
    .select({ meetingUrl: groupEvents.meetingUrl })
    .from(groupEvents)
    .where(eq(groupEvents.id, event.id))
    .limit(1)
  if (!current?.meetingUrl) {
    throw new GroupError(
      "O Google não criou o link. Confira a conexão da agenda em Configurações ou cole um link em Editar.",
      502,
    )
  }
}

const DELETED_REASON = "o evento foi removido pela organização"

/** Quem tinha check-in em um evento futuro é avisado como em um cancelamento. */
async function prepareRemoval(event: GroupEvent) {
  const send =
    event.cancelledAt || hasEnded(event)
      ? null
      : await prepareEventResult({ ...event, cancelledAt: new Date(), cancelReason: DELETED_REASON })
  return async () => {
    await send?.()
    await removeFromCalendar(event)
  }
}

/** Apaga o evento e os check-ins. */
export async function deleteEvent(event: GroupEvent) {
  const announce = await prepareRemoval(event)
  await db.delete(groupEvents).where(eq(groupEvents.id, event.id))
  after(announce)
}

/** Apaga o grupo com pedidos, participações, eventos e check-ins. */
export async function deleteGroup(groupId: string) {
  const upcoming = await db
    .select()
    .from(groupEvents)
    .where(and(eq(groupEvents.groupId, groupId), gt(groupEvents.startsAt, sql`now()`)))
  const announcements = await Promise.all(upcoming.map(prepareRemoval))
  await db.delete(communityGroups).where(eq(communityGroups.id, groupId))
  after(async () => {
    for (const announce of announcements) await announce()
  })
}
