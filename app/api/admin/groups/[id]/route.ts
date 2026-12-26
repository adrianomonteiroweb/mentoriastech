import { NextResponse } from "next/server"
import { logAuditEvent } from "@/lib/audit"
import { groupErrorResponse } from "@/lib/groups/errors"
import { deleteGroup } from "@/lib/groups/events"
import { updateGroup } from "@/lib/groups/groups"
import { listGroupMemberships } from "@/lib/groups/queries"
import { assertResponsible, listResponsibleOptions } from "@/lib/groups/responsible"
import { revalidateGroupPages } from "@/lib/groups/revalidate"
import { groupSchema } from "@/lib/groups/schemas"
import { requireMentorAccess, requireRole } from "@/lib/utils/auth"
import { assertGroupAccess, isAdmin } from "@/lib/utils/mentor-scope"

type Context = { params: Promise<{ id: string }> }

export async function GET(_request: Request, { params }: Context) {
  try {
    const profile = await requireMentorAccess()
    const group = await assertGroupAccess(profile, (await params).id)
    const admin = isAdmin(profile)
    const [memberships, responsibles] = await Promise.all([
      listGroupMemberships(group.id),
      admin ? listResponsibleOptions() : [],
    ])

    return NextResponse.json({
      can_manage: admin,
      responsibles,
      group: {
        id: group.id,
        slug: group.slug,
        name: group.name,
        language: group.language,
        description: group.description,
        max_members: group.maxMembers,
        status: group.status,
        whatsapp_invite_url: group.whatsappInviteUrl ?? "",
        responsible_id: group.responsibleId,
      },
      memberships,
    })
  } catch (error) {
    return groupErrorResponse(error, "[admin/groups/id]")
  }
}

export async function PUT(request: Request, { params }: Context) {
  try {
    const profile = await requireMentorAccess()
    const group = await assertGroupAccess(profile, (await params).id)

    const parsed = groupSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos" },
        { status: 400 },
      )
    }

    const input = parsed.data
    // Só o admin abre ou fecha o grupo e troca o responsável; do mentor, os valores são ignorados.
    const admin = isAdmin(profile)
    const responsibleId = admin ? input.responsible_id : group.responsibleId
    const status = admin ? input.status : group.status
    if (responsibleId !== group.responsibleId) await assertResponsible(responsibleId)
    await updateGroup(group.id, { ...input, status, responsible_id: responsibleId })

    await logAuditEvent({
      actorId: profile.id,
      action: "group.update",
      route: "/api/admin/groups/[id]",
      request,
      metadata: { groupId: group.id, status, maxMembers: input.max_members, responsibleId },
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    return groupErrorResponse(error, "[admin/groups/id]")
  }
}

/** Exclusão definitiva, só para o admin. Leva junto pedidos, membros, eventos e check-ins. */
export async function DELETE(request: Request, { params }: Context) {
  try {
    const profile = await requireRole("admin")
    const group = await assertGroupAccess(profile, (await params).id)
    await deleteGroup(group.id)

    revalidateGroupPages()
    await logAuditEvent({
      actorId: profile.id,
      action: "group.delete",
      route: "/api/admin/groups/[id]",
      request,
      metadata: { groupId: group.id, name: group.name },
    })
    return NextResponse.json({ success: true })
  } catch (error) {
    return groupErrorResponse(error, "[admin/groups/id]")
  }
}
