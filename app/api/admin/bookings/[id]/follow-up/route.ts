import { NextResponse } from "next/server"
import { getFollowUp } from "@/lib/db/follow-up"
import { apiErrorResponse } from "@/lib/utils/api-error-response"
import { requireMentorAccess } from "@/lib/utils/auth"
import { assertBookingAccess } from "@/lib/utils/mentor-scope"

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const profile = await requireMentorAccess()
    const { id } = await params
    await assertBookingAccess(profile, id)

    const data = await getFollowUp(profile, id)
    if (!data) {
      return NextResponse.json({ error: "Agendamento nao encontrado" }, { status: 404 })
    }
    return NextResponse.json({ data })
  } catch (error) {
    return apiErrorResponse(error, "[bookings/follow-up]")
  }
}
