import { after } from "next/server"
import { and, eq, inArray, isNull, sql } from "drizzle-orm"
import { communityGroups, db, groupEvents, type GroupEvent } from "@/lib/db"
import { createCalendarEvent, deleteCalendarEvent } from "@/lib/google-calendar"
import { notifyEventResult } from "@/lib/groups/event-notifications"
import { approvedCheckins, approvedGroupIds, isPlaceMissing } from "@/lib/groups/event-queries"
import { NO_PLACE_REASON, NOT_ENOUGH_REASON } from "@/lib/groups/event-status"
import { toEventDateAndTime } from "@/lib/groups/event-time"
import { getDefaultMentorId } from "@/lib/utils/auth"

type Scope = { eventId: string } | { groupId: string } | { memberEmail: string }

const needsResult = sql`(group_events.cancelled_at is null
  and group_events.finalized_at is null
  and group_events.checkin_closes_at <= now())`

const needsMeeting = sql`(group_events.cancelled_at is null
  and group_events.finalized_at is not null
  and group_events.format = 'online'
  and group_events.meeting_url is null
  and group_events.starts_at + make_interval(mins => group_events.duration_minutes) > now()
  and (group_events.meeting_claimed_at is null
    or group_events.meeting_claimed_at < now() - interval '2 minutes'))`

/** A confirmação só é avisada quando o online já tem link para informar. */
const needsNotice = sql`(group_events.notified_at is null
  and group_events.starts_at + make_interval(mins => group_events.duration_minutes) > now()
  and (group_events.cancelled_at is not null
    or (group_events.finalized_at is not null
      and (group_events.format = 'in_person' or group_events.meeting_url is not null))))`

function inScope(scope: Scope) {
  if ("eventId" in scope) return eq(groupEvents.id, scope.eventId)
  if ("groupId" in scope) return eq(groupEvents.groupId, scope.groupId)
  return inArray(groupEvents.groupId, approvedGroupIds(scope.memberEmail))
}

/**
 * Conclui o que já venceu: grava o resultado do check-in, cria a reunião e
 * avisa por e-mail. Roda no primeiro acesso depois do prazo, sem tarefa
 * agendada, e cada passo acontece uma única vez. Falha aqui não derruba a tela.
 */
export async function settleEvents(scope: Scope): Promise<void> {
  try {
    const due = await db
      .select({ id: groupEvents.id })
      .from(groupEvents)
      .where(and(inScope(scope), sql`(${needsResult} or ${needsMeeting} or ${needsNotice})`))
      .limit(10)
    await Promise.all(due.map((event) => settleEvent(event.id)))
  } catch (error) {
    console.error("[groups/settle] Error:", error)
  }
}

async function settleEvent(eventId: string) {
  await saveResult(eventId)
  await ensureMeeting(eventId)

  const [notified] = await db
    .update(groupEvents)
    .set({ notifiedAt: new Date() })
    .where(and(eq(groupEvents.id, eventId), needsNotice))
    .returning()
  if (notified) after(() => notifyEventResult(notified))
}

async function saveResult(eventId: string) {
  // Trava antes de contar: um check-in que chegou no último segundo é visto.
  const cancelReason = sql`case
    when ${isPlaceMissing} then ${NO_PLACE_REASON}::text
    when ${approvedCheckins} < group_events.min_participants then ${NOT_ENOUGH_REASON}::text
  end`
  await db.batch([
    db
      .select({ id: groupEvents.id })
      .from(groupEvents)
      .where(eq(groupEvents.id, eventId))
      .for("update"),
    db
      .update(groupEvents)
      .set({
        finalizedAt: sql`now()`,
        cancelledAt: sql`case when ${cancelReason} is null then null else now() end`,
        cancelReason,
        updatedAt: sql`now()`,
      })
      .where(and(eq(groupEvents.id, eventId), needsResult)),
  ])
}

async function ensureMeeting(eventId: string) {
  const [event] = await db
    .update(groupEvents)
    .set({ meetingClaimedAt: sql`now()` })
    .where(and(eq(groupEvents.id, eventId), needsMeeting))
    .returning()
  if (!event) return

  try {
    const [group] = await db
      .select({ name: communityGroups.name, responsibleId: communityGroups.responsibleId })
      .from(communityGroups)
      .where(eq(communityGroups.id, event.groupId))
      .limit(1)
    const meeting = await createMeeting(event, group)
    if (!meeting) return

    const [saved] = await db
      .update(groupEvents)
      .set({
        meetingUrl: meeting.url,
        calendarEventId: meeting.eventId,
        calendarOwnerId: meeting.ownerId,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(groupEvents.id, eventId),
          isNull(groupEvents.cancelledAt),
          isNull(groupEvents.meetingUrl),
        ),
      )
      .returning({ id: groupEvents.id })
    // Cancelado, excluído ou com link colado à mão enquanto o Google respondia.
    if (!saved) await deleteCalendarEvent({ mentorId: meeting.ownerId, eventId: meeting.eventId })
  } catch (error) {
    console.error("[groups/settle] Falha ao criar a reunião:", error)
  }
}

/** Tenta a agenda do responsável e, se ela não funcionar, a do admin. */
async function createMeeting(
  event: GroupEvent,
  group: { name: string; responsibleId: string | null },
) {
  const { date, time } = toEventDateAndTime(event.startsAt)
  const owners = new Set([group.responsibleId, await getDefaultMentorId()])
  for (const ownerId of owners) {
    if (!ownerId) continue
    try {
      const created = await createCalendarEvent({
        mentorId: ownerId,
        summary: `${event.title} - ${group.name}`,
        description: event.description ?? "",
        date,
        time,
        durationMinutes: event.durationMinutes,
      })
      if (created?.meetLink) return { ownerId, eventId: created.eventId, url: created.meetLink }
      if (created) await deleteCalendarEvent({ mentorId: ownerId, eventId: created.eventId })
    } catch (error) {
      console.error("[groups/settle] Agenda indisponível:", error)
    }
  }
  return null
}
