import { NextResponse } from "next/server"
import { logAuditEvent } from "@/lib/audit"
import { groupErrorResponse } from "@/lib/groups/errors"
import { listAdminEvents } from "@/lib/groups/event-queries"
import { toEventDateAndTime } from "@/lib/groups/event-time"
import { createEvents } from "@/lib/groups/events"
import { adminEventCreateSchema } from "@/lib/groups/schemas"
import { settleEvents } from "@/lib/groups/settle-events"
import { requireMentorAccess } from "@/lib/utils/auth"
import { assertGroupAccess } from "@/lib/utils/mentor-scope"

type Context = { params: Promise<{ id: string }> }

export async function GET(_request: Request, { params }: Context) {
  try {
    const profile = await requireMentorAccess()
    const group = await assertGroupAccess(profile, (await params).id)
    await settleEvents({ groupId: group.id })
    const events = await listAdminEvents(group.id)
    return NextResponse.json({
      data: events.map((event) => ({
        id: event.id,
        title: event.title,
        description: event.description ?? "",
        format: event.format,
        starts_at: event.startsAt,
        ...toEventDateAndTime(event.startsAt),
        duration_minutes: event.durationMinutes,
        min_participants: event.minParticipants,
        max_participants: event.maxParticipants,
        checkin_closes_at: event.checkinClosesAt,
        neighborhood: event.neighborhood ?? "",
        address: event.address ?? "",
        meeting_url: event.meetingUrl ?? "",
        is_finalized: event.finalizedAt !== null,
        status: event.status,
        checkins: event.checkins.map(({ profileId, name }) => ({ profile_id: profileId, name })),
      })),
    })
  } catch (error) {
    return groupErrorResponse(error, "[admin/groups/events]")
  }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const profile = await requireMentorAccess()
    const group = await assertGroupAccess(profile, (await params).id)
    const parsed = adminEventCreateSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos" },
        { status: 400 },
      )
    }

    const { repeat_weeks, ...input } = parsed.data
    const { ids, skippedHolidays } = await createEvents(group.id, input, repeat_weeks)
    await logAuditEvent({
      actorId: profile.id,
      action: "group.event.create",
      route: "/api/admin/groups/[id]/events",
      request,
      metadata: { groupId: group.id, eventIds: ids },
    })
    return NextResponse.json({ data: { ids, skipped_holidays: skippedHolidays } }, { status: 201 })
  } catch (error) {
    return groupErrorResponse(error, "[admin/groups/events]")
  }
}
