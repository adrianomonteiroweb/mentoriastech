import { NextResponse } from "next/server"
import { z } from "zod"
import { logAuditEvent } from "@/lib/audit"
import { groupErrorResponse } from "@/lib/groups/errors"
import { leaveGroup } from "@/lib/groups/memberships"
import { revalidateGroupPages } from "@/lib/groups/revalidate"
import { requireMenteeAccess } from "@/lib/utils/mentee-access"

/** O membro sai do grupo ou desiste do pedido. */
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ membershipId: string }> },
) {
  try {
    const session = await requireMenteeAccess()
    const { membershipId } = await params
    if (!z.string().uuid().safeParse(membershipId).success) {
      return NextResponse.json({ error: "Participação não encontrada" }, { status: 404 })
    }

    const { profileId, groupId } = await leaveGroup(membershipId, session.email)
    revalidateGroupPages()
    await logAuditEvent({
      actorId: profileId,
      targetUserId: profileId,
      action: "group.membership.leave",
      route: "/api/minhas-mentorias/groups/[membershipId]",
      request,
      metadata: { groupId, membershipId },
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    return groupErrorResponse(error, "[minhas-mentorias/groups]")
  }
}
