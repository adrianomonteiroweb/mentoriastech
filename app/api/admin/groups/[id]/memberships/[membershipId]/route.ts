import { NextResponse } from "next/server"
import { z } from "zod"
import { logAuditEvent } from "@/lib/audit"
import { groupErrorResponse } from "@/lib/groups/errors"
import { decideMembership } from "@/lib/groups/memberships"
import { notifyApproval, notifyRejection } from "@/lib/groups/notifications"
import { revalidateGroupPages } from "@/lib/groups/revalidate"
import { requireMentorAccess } from "@/lib/utils/auth"
import { assertGroupAccess } from "@/lib/utils/mentor-scope"

const schema = z.object({ decision: z.enum(["approve", "reject", "remove"]) })

export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string; membershipId: string }> },
) {
  try {
    const profile = await requireMentorAccess()
    const { id, membershipId } = await params
    const group = await assertGroupAccess(profile, id)

    const parsed = schema.safeParse(await request.json().catch(() => null))
    if (!parsed.success || !z.string().uuid().safeParse(membershipId).success) {
      return NextResponse.json({ error: "Dados inválidos" }, { status: 400 })
    }

    const { decision } = parsed.data
    const member = await decideMembership({
      groupId: group.id,
      membershipId,
      decision,
      actorId: profile.id,
    })

    revalidateGroupPages()
    await logAuditEvent({
      actorId: profile.id,
      targetUserId: member.profileId,
      action: `group.membership.${decision}`,
      route: "/api/admin/groups/[id]/memberships/[membershipId]",
      request,
      metadata: { groupId: group.id, membershipId },
    })

    // A decisão já está gravada: falha no aviso não a desfaz, só é informada.
    let emailSent: boolean | null = null
    if (decision !== "remove") {
      const { name, email, hasPassword } = member
      const recipient = { name, email, groupName: group.name }
      emailSent = await (
        decision === "approve"
          ? notifyApproval({ ...recipient, hasPassword, requestUrl: request.url })
          : notifyRejection(recipient)
      ).catch((error) => {
        console.error("[admin/groups/memberships] Email error:", error)
        return false
      })
    }

    return NextResponse.json({ success: true, email_sent: emailSent })
  } catch (error) {
    return groupErrorResponse(error, "[admin/groups/memberships]")
  }
}
