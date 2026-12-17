import { NextResponse } from "next/server"
import { inArray } from "drizzle-orm"
import { db, profiles } from "@/lib/db"
import { toMentoringTopic } from "@/lib/db/mappers"
import { listOfferedTopics } from "@/lib/db/topics"

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url)
    const mentorId = searchParams.get("mentorId")

    const topics = await listOfferedTopics(mentorId)

    const mentorIds = Array.from(new Set(topics.map((topic) => topic.mentorId)))
    // Só nome e foto do mentor — nunca email/whatsapp.
    const mentors = mentorIds.length
      ? await db
          .select({
            id: profiles.id,
            fullName: profiles.fullName,
            avatarUrl: profiles.avatarUrl,
          })
          .from(profiles)
          .where(inArray(profiles.id, mentorIds))
      : []
    const mentorById = new Map(mentors.map((mentor) => [mentor.id, mentor]))

    return NextResponse.json({
      topics: topics.map((topic) => {
        const mentor = mentorById.get(topic.mentorId)
        return {
          ...toMentoringTopic(topic),
          mentor_name: mentor?.fullName?.trim() || "Mentor",
          mentor_avatar_url: mentor?.avatarUrl ?? null,
        }
      }),
    })
  } catch (error) {
    console.error("[topics] Error:", error)
    return NextResponse.json({ error: "Erro ao carregar temas" }, { status: 500 })
  }
}
