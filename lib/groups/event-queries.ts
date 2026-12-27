import { and, asc, eq, getTableColumns, gt, inArray, sql, type SQL } from "drizzle-orm"
import { communityGroups, db, groupEventCheckins, groupEvents, groupMemberships, groupPlaces, profiles } from "@/lib/db"
import { getEventStatus, type EventStatus } from "@/lib/groups/event-status"
import type { EventPlace } from "@/lib/groups/place-format"
import type { MembershipStatus } from "@/lib/groups/status"

/** Só conta quem segue aprovado no grupo. Usar em consultas ou updates de group_events. */
export const approvedCheckins = sql<number>`(
  select count(*)::int from group_event_checkins c
  join group_memberships m on m.profile_id = c.profile_id and m.status = 'approved'
  where c.event_id = group_events.id and m.group_id = group_events.group_id
)`

/** Presencial ainda sem local. Usar em consultas ou updates de group_events. */
export const isPlaceMissing = sql`(group_events.format = 'in_person' and group_events.place_id is null)`

export const placeColumns = {
  id: groupPlaces.id,
  name: groupPlaces.name,
  meetingPoint: groupPlaces.meetingPoint,
  address: groupPlaces.address,
  neighborhood: groupPlaces.neighborhood,
  mapUrl: groupPlaces.mapUrl,
}

const hasNotEnded = sql`${groupEvents.startsAt} + make_interval(mins => ${groupEvents.durationMinutes}) > now()`

/** Dados públicos do evento. NUNCA incluir o link da reunião nem quem fez check-in. */
export interface PublicEvent {
  id: string
  groupId: string
  groupName: string
  groupSlug: string
  title: string
  description: string | null
  format: "online" | "in_person"
  startsAt: Date
  durationMinutes: number
  /** Vazio no online e enquanto o presencial está com o local a definir. */
  place: EventPlace | null
  minParticipants: number
  maxParticipants: number
  checkinOpensAt: Date
  checkinClosesAt: Date
  checkinCount: number
  status: EventStatus
}

async function selectPublicEvents(where: SQL | undefined): Promise<PublicEvent[]> {
  const rows = await db
    .select({
      id: groupEvents.id,
      groupId: groupEvents.groupId,
      groupName: communityGroups.name,
      groupSlug: communityGroups.slug,
      title: groupEvents.title,
      description: groupEvents.description,
      format: groupEvents.format,
      startsAt: groupEvents.startsAt,
      durationMinutes: groupEvents.durationMinutes,
      placeId: groupEvents.placeId,
      place: placeColumns,
      minParticipants: groupEvents.minParticipants,
      maxParticipants: groupEvents.maxParticipants,
      checkinOpensAt: groupEvents.checkinOpensAt,
      checkinClosesAt: groupEvents.checkinClosesAt,
      cancelledAt: groupEvents.cancelledAt,
      cancelReason: groupEvents.cancelReason,
      finalizedAt: groupEvents.finalizedAt,
      checkinCount: approvedCheckins,
    })
    .from(groupEvents)
    .innerJoin(communityGroups, eq(communityGroups.id, groupEvents.groupId))
    .leftJoin(groupPlaces, eq(groupPlaces.id, groupEvents.placeId))
    .where(and(inArray(communityGroups.status, ["open", "closed"]), where))
    .orderBy(asc(groupEvents.startsAt))
    .limit(100)

  return rows.map(({ placeId, cancelledAt, cancelReason, finalizedAt, ...event }) => ({
    ...event,
    status: getEventStatus({ ...event, placeId, cancelledAt, cancelReason, finalizedAt }),
  }))
}

/** Eventos que ainda não terminaram, do mais próximo ao mais distante. */
export async function listUpcomingEvents(groupId?: string): Promise<PublicEvent[]> {
  return selectPublicEvents(
    and(hasNotEnded, groupId === undefined ? undefined : eq(groupEvents.groupId, groupId)),
  )
}

export async function getPublicEvent(eventId: string): Promise<PublicEvent | null> {
  const [event] = await selectPublicEvents(eq(groupEvents.id, eventId))
  return event ?? null
}

/** O que a pessoa logada pode ver e fazer em um evento. */
export interface MemberEventAccess {
  eventId: string
  membership: MembershipStatus | null
  checkedIn: boolean
  meetingUrl: string | null
}

export async function getMemberEventAccess(
  email: string,
  eventIds: string[],
): Promise<Map<string, MemberEventAccess>> {
  if (eventIds.length === 0) return new Map()
  const rows = await db
    .select({
      eventId: groupEvents.id,
      membership: groupMemberships.status,
      checkinId: groupEventCheckins.id,
      meetingUrl: groupEvents.meetingUrl,
      finalizedAt: groupEvents.finalizedAt,
      cancelledAt: groupEvents.cancelledAt,
    })
    .from(groupEvents)
    .innerJoin(profiles, eq(profiles.email, email.trim().toLowerCase()))
    .leftJoin(
      groupMemberships,
      and(
        eq(groupMemberships.groupId, groupEvents.groupId),
        eq(groupMemberships.profileId, profiles.id),
      ),
    )
    .leftJoin(
      groupEventCheckins,
      and(
        eq(groupEventCheckins.eventId, groupEvents.id),
        eq(groupEventCheckins.profileId, profiles.id),
      ),
    )
    .where(inArray(groupEvents.id, eventIds))

  return new Map(
    rows.map((row) => {
      const checkedIn = row.membership === "approved" && row.checkinId !== null
      const canSeeMeeting = checkedIn && !row.cancelledAt && row.finalizedAt !== null
      return [
        row.eventId,
        {
          eventId: row.eventId,
          membership: row.membership,
          checkedIn,
          meetingUrl: canSeeMeeting ? row.meetingUrl : null,
        },
      ]
    }),
  )
}

export interface MemberEvent {
  event: PublicEvent
  access: MemberEventAccess
}

/** Próximos eventos dos grupos em que a pessoa participa. */
export async function listMemberEvents(email: string): Promise<MemberEvent[]> {
  const events = await selectPublicEvents(and(hasNotEnded, inArray(groupEvents.groupId, approvedGroupIds(email))))
  const access = await getMemberEventAccess(email, events.map((event) => event.id))
  return events.flatMap((event) => {
    const own = access.get(event.id)
    return own ? [{ event, access: own }] : []
  })
}

export function approvedGroupIds(email: string) {
  return db
    .select({ id: groupMemberships.groupId })
    .from(groupMemberships)
    .innerJoin(profiles, eq(profiles.id, groupMemberships.profileId))
    .where(
      and(eq(profiles.email, email.trim().toLowerCase()), eq(groupMemberships.status, "approved")),
    )
}

/** Eventos para o painel, com os dados privados e quem fez check-in. */
export async function listAdminEvents(groupId: string) {
  const [events, checkins] = await Promise.all([
    db
      .select({ ...getTableColumns(groupEvents), place: placeColumns, checkinCount: approvedCheckins })
      .from(groupEvents)
      .leftJoin(groupPlaces, eq(groupPlaces.id, groupEvents.placeId))
      .where(
        and(
          eq(groupEvents.groupId, groupId),
          gt(groupEvents.startsAt, sql`now() - interval '90 days'`),
        ),
      )
      .orderBy(asc(groupEvents.startsAt)),
    listCheckins(eq(groupEvents.groupId, groupId)),
  ])

  return events.map((event) => ({
    ...event,
    status: getEventStatus(event),
    checkins: checkins.filter((item) => item.eventId === event.id),
  }))
}

/** Quem fez check-in e segue aprovado no grupo. Contém e-mail: só para o painel e os avisos. */
export async function listCheckins(where: SQL) {
  return db
    .select({
      eventId: groupEventCheckins.eventId,
      profileId: groupEventCheckins.profileId,
      name: groupMemberships.name,
      email: profiles.email,
    })
    .from(groupEventCheckins)
    .innerJoin(groupEvents, eq(groupEvents.id, groupEventCheckins.eventId))
    .innerJoin(
      groupMemberships,
      and(
        eq(groupMemberships.groupId, groupEvents.groupId),
        eq(groupMemberships.profileId, groupEventCheckins.profileId),
        eq(groupMemberships.status, "approved"),
      ),
    )
    .innerJoin(profiles, eq(profiles.id, groupEventCheckins.profileId))
    .where(where)
    .orderBy(asc(groupMemberships.name))
}

export type EventRecipient = Awaited<ReturnType<typeof listCheckins>>[number]
