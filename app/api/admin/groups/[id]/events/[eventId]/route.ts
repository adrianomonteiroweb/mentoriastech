import { NextResponse } from "next/server"
import { z } from "zod"
import { logAuditEvent } from "@/lib/audit"
import type { GroupEvent } from "@/lib/db"
import { addCheckin, removeCheckin } from "@/lib/groups/checkins"
import { groupErrorResponse } from "@/lib/groups/errors"
import {
  cancelEvent, closeCheckin, deleteEvent, loadEvent, openCheckin, retryMeeting, updateEvent,
} from "@/lib/groups/events"
import { adminEventUpdateSchema, cancelReasonSchema } from "@/lib/groups/schemas"
import { requireMentorAccess } from "@/lib/utils/auth"
import { assertGroupAccess } from "@/lib/utils/mentor-scope"

type Context = { params: Promise<{ id: string; eventId: string }> }

const ROUTE = "/api/admin/groups/[id]/events/[eventId]"

const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("open_checkin") }),
  z.object({ action: z.literal("close_checkin") }),
  z.object({ action: z.literal("retry_meeting") }),
  z.object({ action: z.literal("cancel"), reason: cancelReasonSchema }),
  z.object({ action: z.literal("add_checkin"), profile_id: z.string().uuid() }),
  z.object({ action: z.literal("remove_checkin"), profile_id: z.string().uuid() }),
])

type Action = z.infer<typeof actionSchema>

function runAction(event: GroupEvent, input: Action): Promise<void> {
  switch (input.action) {
    case "open_checkin":
      return openCheckin(event)
    case "close_checkin":
      return closeCheckin(event)
    case "retry_meeting":
      return retryMeeting(event)
    case "cancel":
      return cancelEvent(event, input.reason)
    case "add_checkin":
      return addCheckin({ eventId: event.id, profileId: input.profile_id, source: "admin" })
    case "remove_checkin":
      return removeCheckin({ eventId: event.id, profileId: input.profile_id })
  }
}

async function authorize(params: Context["params"]) {
  const profile = await requireMentorAccess()
  const { id, eventId } = await params
  const group = await assertGroupAccess(profile, id)
  return { profile, event: await loadEvent(eventId, group.id) }
}

function invalid(error: z.ZodError) {
  return NextResponse.json({ error: error.issues[0]?.message || "Dados inválidos" }, { status: 400 })
}

export async function PUT(request: Request, { params }: Context) {
  try {
    const { profile, event } = await authorize(params)
    const parsed = adminEventUpdateSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return invalid(parsed.error)

    await updateEvent(event, parsed.data)
    await logAuditEvent({
      actorId: profile.id,
      action: "group.event.update",
      route: ROUTE,
      request,
      metadata: { groupId: event.groupId, eventId: event.id },
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    return groupErrorResponse(error, "[admin/groups/events/id]")
  }
}

/** Ações do responsável: check-in, cancelamento e nova tentativa do link. */
export async function POST(request: Request, { params }: Context) {
  try {
    const { profile, event } = await authorize(params)
    const parsed = actionSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return invalid(parsed.error)

    await runAction(event, parsed.data)
    await logAuditEvent({
      actorId: profile.id,
      targetUserId: "profile_id" in parsed.data ? parsed.data.profile_id : null,
      action: `group.event.${parsed.data.action}`,
      route: ROUTE,
      request,
      metadata: { groupId: event.groupId, eventId: event.id },
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    return groupErrorResponse(error, "[admin/groups/events/id]")
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const { profile, event } = await authorize(params)
    await deleteEvent(event)
    await logAuditEvent({
      actorId: profile.id,
      action: "group.event.delete",
      route: ROUTE,
      request,
      metadata: { groupId: event.groupId, eventId: event.id, title: event.title },
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    return groupErrorResponse(error, "[admin/groups/events/id]")
  }
}
