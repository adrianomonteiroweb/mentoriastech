import { NextResponse } from "next/server"
import { logAuditEvent } from "@/lib/audit"
import { setMemberCheckin } from "@/lib/groups/checkins"
import { groupErrorResponse } from "@/lib/groups/errors"
import { isUuid } from "@/lib/groups/events"
import { requireMenteeAccess } from "@/lib/utils/mentee-access"

type Context = { params: Promise<{ id: string }> }

async function change(request: Request, params: Context["params"], going: boolean) {
  try {
    const session = await requireMenteeAccess()
    const { id } = await params
    if (!isUuid(id)) return NextResponse.json({ error: "Evento não encontrado" }, { status: 404 })

    const profileId = await setMemberCheckin(session.email, id, going)
    await logAuditEvent({
      actorId: profileId,
      targetUserId: profileId,
      action: going ? "group.event.checkin" : "group.event.checkin_undo",
      route: "/api/minhas-mentorias/group-events/[id]/check-in",
      request,
      metadata: { eventId: id },
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    return groupErrorResponse(error, "[minhas-mentorias/group-events]")
  }
}

export async function POST(request: Request, { params }: Context) {
  return change(request, params, true)
}

export async function DELETE(request: Request, { params }: Context) {
  return change(request, params, false)
}
