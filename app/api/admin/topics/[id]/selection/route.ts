import { NextResponse } from "next/server"
import { and, eq, inArray, isNull } from "drizzle-orm"
import { selectTopicSchema } from "@/lib/booking/topic-schema"
import { db, mentoringTopics, profiles } from "@/lib/db"
import { setMentorTopic } from "@/lib/db/topics"
import { AuthError, requireMentorAccess } from "@/lib/utils/auth"

/** Marca ou desmarca um tema: o mentor para si, o admin para qualquer mentor. */
export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const profile = await requireMentorAccess()
    const { id } = await params

    const parsed = selectTopicSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json({ error: "Dados inválidos" }, { status: 400 })
    }
    const isAdmin = profile.role === "admin"
    const mentorId = parsed.data.mentor_id ?? profile.id
    if (!isAdmin && mentorId !== profile.id) {
      return NextResponse.json({ error: "Você só altera os seus temas" }, { status: 403 })
    }

    const [topic] = await db
      .select({ isActive: mentoringTopics.isActive })
      .from(mentoringTopics)
      .where(and(eq(mentoringTopics.id, id), isNull(mentoringTopics.archivedAt)))
      .limit(1)
    if (!topic || (!isAdmin && !topic.isActive)) {
      return NextResponse.json({ error: "Tema não encontrado" }, { status: 404 })
    }

    if (mentorId !== profile.id) {
      const [mentor] = await db
        .select({ id: profiles.id })
        .from(profiles)
        .where(and(eq(profiles.id, mentorId), inArray(profiles.role, ["admin", "mentor"])))
        .limit(1)
      if (!mentor) {
        return NextResponse.json({ error: "Mentor não encontrado" }, { status: 404 })
      }
    }

    await setMentorTopic(mentorId, id, parsed.data.selected)
    return NextResponse.json({ success: true })
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error("[admin/topics/selection] Error:", error)
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }
}
