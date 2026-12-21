import { NextResponse } from "next/server"
import { z } from "zod"
import { getMentorSettings, saveMentorSettings } from "@/lib/db/mentor-settings"
import { apiErrorResponse } from "@/lib/utils/api-error-response"
import { requireMentorAccess } from "@/lib/utils/auth"

function itemsSchema(maxLabel: number) {
  return z
    .array(
      z.object({
        id: z.string().trim().min(1).max(100),
        label: z.string().trim().min(1, "Preencha todos os itens.").max(maxLabel),
      }),
    )
    .refine((items) => new Set(items.map((item) => item.id)).size === items.length, {
      message: "Itens repetidos.",
    })
}

const updateSchema = z.object({
  noteTags: itemsSchema(40)
    .refine((items) => items.length > 0, { message: "Mantenha ao menos uma etiqueta." })
    .refine((items) => items.length <= 12, { message: "Use no máximo 12 etiquetas." })
    .optional(),
  checklist: itemsSchema(200)
    .refine((items) => items.length <= 40, { message: "Use no máximo 40 itens." })
    .optional(),
})

/** Etiquetas e checklist do próprio mentor. */
export async function GET() {
  try {
    const profile = await requireMentorAccess()
    return NextResponse.json({ data: await getMentorSettings(profile.id) })
  } catch (error) {
    return apiErrorResponse(error, "[mentor-settings]")
  }
}

export async function PUT(request: Request) {
  try {
    const profile = await requireMentorAccess()
    const parsed = updateSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Dados invalidos" },
        { status: 400 },
      )
    }
    await saveMentorSettings(profile.id, parsed.data)
    return NextResponse.json({ data: await getMentorSettings(profile.id) })
  } catch (error) {
    return apiErrorResponse(error, "[mentor-settings]")
  }
}
