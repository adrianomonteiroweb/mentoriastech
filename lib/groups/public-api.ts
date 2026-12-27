import { NextResponse } from "next/server"
import { eq } from "drizzle-orm"
import type { z } from "zod"
import { logAuditEvent } from "@/lib/audit"
import { communityGroups, db } from "@/lib/db"
import { GroupError, groupErrorResponse } from "@/lib/groups/errors"
import type { PublicEvent } from "@/lib/groups/event-queries"
import { isUuid } from "@/lib/groups/events"
import { getMapUrl, PLACE_CITY, type EventPlace } from "@/lib/groups/place-format"
import type { PublicGroup } from "@/lib/groups/queries"
import { SITE_URL } from "@/lib/site"
import { enforcePublicPostRateLimit, PublicPostError, readLimitedJson } from "@/lib/utils/public-post"

const LOG_TAG = "[public/groups]"
const RATE_LIMIT_TARGET = "public_groups_write"

type Handler<P> = (request: Request, params: P) => Promise<unknown>
type Context<P> = { params: Promise<P> }

/**
 * Rotas públicas de grupos e eventos, SEM token por decisão do dono.
 * Mitigações: limite por IP nas gravações, corpo de até 32 KB, auditoria,
 * textos sem links, campos privados recusados e nenhuma exclusão.
 * Para exigir token no futuro, basta conferi-lo em `publicWrite`.
 */
export function publicRead<P>(handler: Handler<P>) {
  return async (request: Request, { params }: Context<P>) => {
    try {
      return NextResponse.json({ data: await handler(request, await params) })
    } catch (error) {
      return publicErrorResponse(error)
    }
  }
}

export function publicWrite<P>(action: string, handler: Handler<P>, status = 200) {
  return async (request: Request, { params }: Context<P>) => {
    try {
      await enforcePublicPostRateLimit(request, RATE_LIMIT_TARGET)
      const resolved = await params
      const data = await handler(request, resolved)
      await logAuditEvent({
        action: `public_api.${action}`,
        route: new URL(request.url).pathname,
        request,
        metadata: { params: resolved ?? {}, result: data as Record<string, unknown> },
      })
      return NextResponse.json({ data }, { status })
    } catch (error) {
      return publicErrorResponse(error)
    }
  }
}

function publicErrorResponse(error: unknown) {
  if (error instanceof PublicPostError) {
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  return groupErrorResponse(error, LOG_TAG)
}

export async function parseBody<S extends z.ZodTypeAny>(request: Request, schema: S): Promise<z.output<S>> {
  const parsed = schema.safeParse(await readLimitedJson(request))
  if (parsed.success) return parsed.data
  const [issue] = parsed.error.issues
  const message =
    issue.code === "unrecognized_keys"
      ? `Campos não aceitos: ${issue.keys.join(", ")}`
      : [issue.path.join("."), issue.message].filter(Boolean).join(": ")
  throw new GroupError(message, 400)
}

/** Aceita o id ou o slug, como em /grupos/[slug]. */
export async function resolveGroupId(idOrSlug: string): Promise<string> {
  const [group] = await db
    .select({ id: communityGroups.id })
    .from(communityGroups)
    .where(eq(isUuid(idOrSlug) ? communityGroups.id : communityGroups.slug, idOrSlug))
    .limit(1)
  if (!group) throw new GroupError("Grupo não encontrado", 404)
  return group.id
}

export function toApiGroup(group: PublicGroup) {
  return {
    id: group.id,
    slug: group.slug,
    name: group.name,
    language: group.language,
    description: group.description,
    status: group.status,
    accepts_requests: group.availability.isOpen,
    detail: group.availability.detail,
    max_members: group.maxMembers,
    member_count: group.memberCount,
    url: `${SITE_URL}/grupos/${group.slug}`,
  }
}

export function toApiPlace(place: EventPlace) {
  return {
    id: place.id,
    name: place.name,
    meeting_point: place.meetingPoint,
    address: place.address,
    neighborhood: place.neighborhood,
    city: PLACE_CITY,
    map_url: getMapUrl(place),
  }
}

/** Lista fechada de campos: nada privado entra aqui, mesmo que a consulta mude. */
export function toApiEvent(event: PublicEvent) {
  return {
    id: event.id,
    group_id: event.groupId,
    title: event.title,
    description: event.description,
    format: event.format,
    city: event.format === "in_person" ? PLACE_CITY : null,
    place: event.place && toApiPlace(event.place),
    starts_at: event.startsAt.toISOString(),
    duration_minutes: event.durationMinutes,
    min_participants: event.minParticipants,
    max_participants: event.maxParticipants,
    checkin_count: event.checkinCount,
    checkin_opens_at: event.checkinOpensAt.toISOString(),
    checkin_closes_at: event.checkinClosesAt.toISOString(),
    checkin: event.status.checkin,
    status: event.status.key,
    status_label: event.status.label,
    detail: event.status.detail,
    url: `${SITE_URL}/grupos/eventos/${event.id}`,
  }
}
