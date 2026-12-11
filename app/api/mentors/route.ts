import { NextResponse } from "next/server"
import { listPublicMentors } from "@/lib/db/public-mentors"

export async function GET() {
  try {
    const mentors = await listPublicMentors()
    return NextResponse.json({ mentors })
  } catch (error) {
    console.error("[mentors] Error:", error)
    return NextResponse.json({ error: "Erro ao carregar mentores" }, { status: 500 })
  }
}
