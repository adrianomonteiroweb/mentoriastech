import { NextResponse } from "next/server"
import { logAuditEvent } from "@/lib/audit"
import { groupErrorResponse } from "@/lib/groups/errors"
import { createGroup } from "@/lib/groups/groups"
import { assertResponsible, listResponsibleOptions } from "@/lib/groups/responsible"
import { listAdminGroups } from "@/lib/groups/queries"
import { groupSchema } from "@/lib/groups/schemas"
import { requireMentorAccess, requireRole } from "@/lib/utils/auth"
import { isAdmin } from "@/lib/utils/mentor-scope"

/** O admin vê todos os grupos; o mentor, só os que ele é responsável. */
export async function GET() {
  try {
    const profile = await requireMentorAccess()
    const admin = isAdmin(profile)
    const [data, responsibles] = await Promise.all([
      listAdminGroups(admin ? undefined : profile.id),
      admin ? listResponsibleOptions() : [],
    ])
    return NextResponse.json({ can_manage: admin, responsibles, data })
  } catch (error) {
    return groupErrorResponse(error, "[admin/groups]")
  }
}

export async function POST(request: Request) {
  try {
    const profile = await requireRole("admin")
    const parsed = groupSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos" },
        { status: 400 },
      )
    }

    const input = parsed.data
    await assertResponsible(input.responsible_id)
    const created = await createGroup(input)

    await logAuditEvent({
      actorId: profile.id,
      action: "group.create",
      route: "/api/admin/groups",
      request,
      metadata: { groupId: created.id },
    })
    return NextResponse.json({ data: created }, { status: 201 })
  } catch (error) {
    return groupErrorResponse(error, "[admin/groups]")
  }
}
