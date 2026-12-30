import { NextResponse } from "next/server"
import { and, eq, isNull } from "drizzle-orm"
import { updateTopicSchema } from "@/lib/booking/topic-schema"
import { db, mentorTopics, mentoringTopics } from "@/lib/db"
import { toMentoringTopic } from "@/lib/db/mappers"
import { findTopicWithSameName } from "@/lib/db/topics"
import { AuthError, requireRole } from "@/lib/utils/auth"

type Context = { params: Promise<{ id: string }> }

function errorResponse(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  console.error("[admin/topics/id] Error:", error)
  return NextResponse.json({ error: "Erro interno" }, { status: 500 })
}

export async function PUT(request: Request, { params }: Context) {
  try {
    await requireRole("admin")
    const { id } = await params

    const parsed = updateTopicSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 })
    }
    const { name, description, track, is_active, requires_materials, extras } = parsed.data

    if (name && (await findTopicWithSameName(name, id))) {
      return NextResponse.json({ error: "Já existe um tema com este nome" }, { status: 409 })
    }

    const [updated] = await db
      .update(mentoringTopics)
      .set({
        ...(name !== undefined && { name }),
        ...(description !== undefined && { description: description || null }),
        ...(track !== undefined && { track }),
        ...(is_active !== undefined && { isActive: is_active }),
        ...(requires_materials !== undefined && { requiresMaterials: requires_materials }),
        ...(extras !== undefined && { extras: extras as unknown as Record<string, unknown>[] }),
      })
      .where(and(eq(mentoringTopics.id, id), isNull(mentoringTopics.archivedAt)))
      .returning()
    if (!updated) {
      return NextResponse.json({ error: "Tema não encontrado" }, { status: 404 })
    }

    return NextResponse.json({ data: toMentoringTopic(updated) })
  } catch (error) {
    return errorResponse(error)
  }
}

/** Remove do sistema, mas mantém o nome no histórico das mentorias já feitas. */
export async function DELETE(_request: Request, { params }: Context) {
  try {
    await requireRole("admin")
    const { id } = await params

    const [archived] = await db
      .update(mentoringTopics)
      .set({ isActive: false, archivedAt: new Date() })
      .where(and(eq(mentoringTopics.id, id), isNull(mentoringTopics.archivedAt)))
      .returning({ id: mentoringTopics.id })
    if (!archived) {
      return NextResponse.json({ error: "Tema não encontrado" }, { status: 404 })
    }
    await db.delete(mentorTopics).where(eq(mentorTopics.topicId, id))

    return NextResponse.json({ success: true })
  } catch (error) {
    return errorResponse(error)
  }
}
