import { NextResponse } from "next/server"
import { logAuditEvent } from "@/lib/audit"
import { groupErrorResponse } from "@/lib/groups/errors"
import { createPlace, listAdminPlaces } from "@/lib/groups/places"
import { placeSchema } from "@/lib/groups/schemas"
import { requireMentorAccess, requireRole } from "@/lib/utils/auth"

/** O mentor responsável também lê, para escolher o local dos eventos. */
export async function GET() {
  try {
    await requireMentorAccess()
    return NextResponse.json({ data: await listAdminPlaces() })
  } catch (error) {
    return groupErrorResponse(error, "[admin/groups/places]")
  }
}

export async function POST(request: Request) {
  try {
    const profile = await requireRole("admin")
    const parsed = placeSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0]?.message || "Dados inválidos" }, { status: 400 })
    }

    const created = await createPlace(parsed.data)
    await logAuditEvent({
      actorId: profile.id,
      action: "group.place.create",
      route: "/api/admin/groups/places",
      request,
      metadata: { placeId: created.id },
    })
    return NextResponse.json({ data: created }, { status: 201 })
  } catch (error) {
    return groupErrorResponse(error, "[admin/groups/places]")
  }
}
