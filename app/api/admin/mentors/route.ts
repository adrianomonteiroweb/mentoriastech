import { NextResponse } from "next/server"
import { requireRole } from "@/lib/utils/auth"
import {
  createMentorSchema,
  createOrPromoteMentor,
  listMentorAccounts,
} from "@/lib/db/mentor-accounts"

function errorResponse(error: unknown) {
  const status = (error as { status?: number }).status || 500
  const message = status === 500 ? "Erro interno" : (error as Error).message || "Erro interno"
  if (status === 500) console.error("[admin/mentors] Error:", error)
  return NextResponse.json({ error: message }, { status })
}

// GET: perfis admin e mentor. Usado no filtro de mentor e em /admin/mentors.
export async function GET() {
  try {
    await requireRole("admin")
    const data = await listMentorAccounts()
    return NextResponse.json({ data })
  } catch (error) {
    return errorResponse(error)
  }
}

// POST: cria conta de mentor ou promove um mentorado existente.
export async function POST(request: Request) {
  try {
    const admin = await requireRole("admin")
    const parsed = createMentorSchema.safeParse(await request.json())
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Dados invalidos" },
        { status: 400 },
      )
    }

    const result = await createOrPromoteMentor(parsed.data, admin.id)
    return NextResponse.json({ data: result }, { status: result.created ? 201 : 200 })
  } catch (error) {
    return errorResponse(error)
  }
}
