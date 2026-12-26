import { NextResponse, after } from "next/server"
import { z } from "zod"
import { groupErrorResponse } from "@/lib/groups/errors"
import { getGroupForRequest, requestMembership } from "@/lib/groups/memberships"
import { notifyNewRequest } from "@/lib/groups/notifications"
import { groupRequestSchema } from "@/lib/groups/schemas"
import { getMenteeAccessSession, normalizeEmail } from "@/lib/utils/mentee-access"
import { enforceToolRateLimit } from "@/lib/utils/tool-rate-limit"

const DAILY_LIMIT = 30

/**
 * Pedido para participar. A resposta é a mesma para e-mail novo, já cadastrado
 * ou já membro, para não revelar quem participa.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params
    if (!z.string().uuid().safeParse(id).success) {
      return NextResponse.json({ error: "Grupo não encontrado" }, { status: 404 })
    }

    const body = await request.json().catch(() => null)
    // Com sessão, vale o e-mail da conta, e não o enviado.
    const session = await getMenteeAccessSession()
    const parsed = groupRequestSchema.safeParse(
      session && body ? { ...body, email: normalizeEmail(session.email) } : body,
    )
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Dados inválidos" },
        { status: 400 },
      )
    }

    const group = await getGroupForRequest(id)
    await enforceToolRateLimit(request, "group_request", DAILY_LIMIT)

    if (await requestMembership(group.id, parsed.data)) {
      const { name, email } = parsed.data
      after(async () => {
        try {
          await notifyNewRequest({ group, name, email })
        } catch (error) {
          console.error("[groups/requests] Notification error:", error)
        }
      })
    }

    return NextResponse.json({ success: true }, { status: 201 })
  } catch (error) {
    return groupErrorResponse(error, "[groups/requests]")
  }
}
