import { eq, sql } from "drizzle-orm"
import { db, groupEvents, profiles } from "@/lib/db"
import { GroupError } from "@/lib/groups/errors"
import { approvedCheckins, getMemberEventAccess, isPlaceMissing } from "@/lib/groups/event-queries"
import { settleEvents } from "@/lib/groups/settle-events"

const lockEvent = (eventId: string) =>
  db
    .select({ id: groupEvents.id })
    .from(groupEvents)
    .where(eq(groupEvents.id, eventId))
    .for("update")

/** Aberto para mudanças: nem cancelado, nem encerrado, nem fora do prazo. */
const acceptsChanges = sql`group_events.cancelled_at is null
  and group_events.finalized_at is null
  and group_events.checkin_closes_at > now()`

/**
 * Registra o check-in. A trava no evento garante o máximo de vagas e impede
 * check-in durante o encerramento. O admin pode registrar antes da abertura.
 */
export async function addCheckin(params: {
  eventId: string
  profileId: string
  source: "member" | "admin"
}) {
  const { eventId, profileId, source } = params
  const [, inserted] = await db.batch([
    lockEvent(eventId),
    db.execute(sql`
      insert into group_event_checkins (event_id, profile_id, source)
      select group_events.id, m.profile_id, ${source}::text
      from group_events
      join group_memberships m on m.group_id = group_events.group_id and m.status = 'approved'
      where group_events.id = ${eventId}::uuid
        and m.profile_id = ${profileId}::uuid
        and ${acceptsChanges}
        and not ${isPlaceMissing}
        and (${source}::text = 'admin' or group_events.checkin_opens_at <= now())
        and ${approvedCheckins} < group_events.max_participants
      on conflict (event_id, profile_id) do nothing
      returning id
    `),
  ])
  if (inserted.rows.length === 0) await explainRefusal(eventId, profileId)
}

/** Descobre por que nada foi gravado. Check-in repetido não é erro. */
async function explainRefusal(eventId: string, profileId: string) {
  const [event] = await db
    .select({
      isOver: sql<boolean>`not (${acceptsChanges})`,
      isPlaceMissing: sql<boolean>`${isPlaceMissing}`,
      isOpen: sql<boolean>`${groupEvents.checkinOpensAt} <= now()`,
      isFull: sql<boolean>`${approvedCheckins} >= ${groupEvents.maxParticipants}`,
    })
    .from(groupEvents)
    .where(eq(groupEvents.id, eventId))
    .limit(1)
  if (!event) throw new GroupError("Evento não encontrado", 404)

  const [profile] = await db
    .select({ email: profiles.email })
    .from(profiles)
    .where(eq(profiles.id, profileId))
    .limit(1)
  const access = profile && (await getMemberEventAccess(profile.email, [eventId])).get(eventId)
  if (access?.membership !== "approved") {
    throw new GroupError("Só membros aprovados do grupo podem fazer check-in.", 403)
  }
  if (access.checkedIn) return
  if (event.isOver) throw new GroupError("O check-in deste evento já foi encerrado.", 409)
  if (event.isPlaceMissing) {
    throw new GroupError("O check-in abre quando o local do evento for definido.", 409)
  }
  if (event.isFull) throw new GroupError("As vagas deste evento estão preenchidas.", 409)
  if (!event.isOpen) throw new GroupError("O check-in deste evento ainda não abriu.", 409)
  throw new GroupError("Não foi possível fazer o check-in. Tente novamente.", 409)
}

export async function removeCheckin(params: { eventId: string; profileId: string }) {
  const { eventId, profileId } = params
  const [, state] = await db.batch([
    lockEvent(eventId),
    db
      .select({ canChange: sql<boolean>`${acceptsChanges}` })
      .from(groupEvents)
      .where(eq(groupEvents.id, eventId)),
    db.execute(sql`
      delete from group_event_checkins using group_events
      where group_events.id = group_event_checkins.event_id
        and group_events.id = ${eventId}::uuid
        and group_event_checkins.profile_id = ${profileId}::uuid
        and ${acceptsChanges}
    `),
  ])
  if (!state[0]) throw new GroupError("Evento não encontrado", 404)
  if (!state[0].canChange) {
    throw new GroupError("O check-in já foi encerrado e não pode mais ser desfeito.", 409)
  }
}

export async function setMemberCheckin(email: string, eventId: string, going: boolean) {
  await settleEvents({ eventId })
  const [profile] = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.email, email.trim().toLowerCase()))
    .limit(1)
  if (!profile) throw new GroupError("Evento não encontrado", 404)

  if (going) await addCheckin({ eventId, profileId: profile.id, source: "member" })
  else await removeCheckin({ eventId, profileId: profile.id })
  return profile.id
}
