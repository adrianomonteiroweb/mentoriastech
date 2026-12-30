import { NextResponse } from "next/server"
import { asc, inArray, max } from "drizzle-orm"
import { createTopicSchema } from "@/lib/booking/topic-schema"
import { db, mentoringTopics, profiles } from "@/lib/db"
import { toMentoringTopic } from "@/lib/db/mappers"
import { findTopicWithSameName, listCatalogTopics } from "@/lib/db/topics"
import { AuthError, requireMentorAccess, requireRole } from "@/lib/utils/auth"

function errorResponse(error: unknown) {
  if (error instanceof AuthError) {
    return NextResponse.json({ error: error.message }, { status: error.status })
  }
  console.error("[admin/topics] Error:", error)
  return NextResponse.json({ error: "Erro interno" }, { status: 500 })
}

/**
 * Catálogo de temas e quem atende cada um. O admin vê tudo e todos os mentores;
 * o mentor vê só os temas ativos e a própria seleção.
 */
export async function GET() {
  try {
    const profile = await requireMentorAccess()
    const isAdmin = profile.role === "admin"

    const [catalog, mentors] = await Promise.all([
      listCatalogTopics(),
      isAdmin
        ? db
            .select({ id: profiles.id, name: profiles.fullName })
            .from(profiles)
            .where(inArray(profiles.role, ["admin", "mentor"]))
            .orderBy(asc(profiles.fullName))
        : [{ id: profile.id, name: profile.full_name }],
    ])
    const visibleMentorIds = new Set(mentors.map((mentor) => mentor.id))

    return NextResponse.json({
      can_manage: isAdmin,
      mentors: mentors.map((mentor) => ({ id: mentor.id, name: mentor.name?.trim() || "Mentor" })),
      data: catalog
        .filter(({ topic }) => isAdmin || topic.isActive)
        .map(({ topic, mentorIds }) => ({
          ...toMentoringTopic(topic),
          mentor_ids: mentorIds.filter((id) => visibleMentorIds.has(id)),
        })),
    })
  } catch (error) {
    return errorResponse(error)
  }
}

export async function POST(request: Request) {
  try {
    await requireRole("admin")

    const parsed = createTopicSchema.safeParse(await request.json().catch(() => null))
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 })
    }
    if (await findTopicWithSameName(parsed.data.name)) {
      return NextResponse.json({ error: "Já existe um tema com este nome" }, { status: 409 })
    }

    const [{ last }] = await db
      .select({ last: max(mentoringTopics.sortOrder) })
      .from(mentoringTopics)
    const [created] = await db
      .insert(mentoringTopics)
      .values({
        name: parsed.data.name,
        description: parsed.data.description || null,
        track: parsed.data.track,
        requiresMaterials: parsed.data.requires_materials,
        extras: parsed.data.extras,
        category: "free",
        sortOrder: (last ?? 0) + 1,
      })
      .returning()

    return NextResponse.json(
      { data: { ...toMentoringTopic(created), mentor_ids: [] } },
      { status: 201 },
    )
  } catch (error) {
    return errorResponse(error)
  }
}
