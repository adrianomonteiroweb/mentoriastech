import { NextResponse } from "next/server"
import { z } from "zod"
import { logAuditEvent } from "@/lib/audit"
import { groupErrorResponse } from "@/lib/groups/errors"
import { deletePlace, setPlaceArchived, updatePlace } from "@/lib/groups/places"
import { placeSchema } from "@/lib/groups/schemas"
import { requireRole } from "@/lib/utils/auth"

type Context = { params: Promise<{ id: string }> }

const LOG_TAG = "[admin/groups/places/id]"
const archiveSchema = z.object({ archived: z.boolean() })

function audit(request: Request, actorId: string, action: string, placeId: string) {
  return logAuditEvent({
    actorId,
    action: `group.place.${action}`,
    route: "/api/admin/groups/places/[id]",
    request,
    metadata: { placeId },
  })
}

function invalid(error: z.ZodError) {
  return NextResponse.json({ error: error.issues[0]?.message || "Dados inválidos" }, { status: 400 })
}

export async function PUT(request: Request, { params }: Context) {
  try {
    const profile = await requireRole("admin")
    const { id } = await params
    const parsed = placeSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return invalid(parsed.error)

    await updatePlace(id, parsed.data)
    await audit(request, profile.id, "update", id)
    return NextResponse.json({ success: true })
  } catch (error) {
    return groupErrorResponse(error, LOG_TAG)
  }
}

/** Arquiva ou volta a oferecer o local. */
export async function PATCH(request: Request, { params }: Context) {
  try {
    const profile = await requireRole("admin")
    const { id } = await params
    const parsed = archiveSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return invalid(parsed.error)

    await setPlaceArchived(id, parsed.data.archived)
    await audit(request, profile.id, parsed.data.archived ? "archive" : "restore", id)
    return NextResponse.json({ success: true })
  } catch (error) {
    return groupErrorResponse(error, LOG_TAG)
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const profile = await requireRole("admin")
    const { id } = await params
    await deletePlace(id)
    await audit(request, profile.id, "delete", id)
    return NextResponse.json({ success: true })
  } catch (error) {
    return groupErrorResponse(error, LOG_TAG)
  }
}
