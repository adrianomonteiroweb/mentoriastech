import { eq } from "drizzle-orm"
import { NextResponse } from "next/server"
import { logAuditEvent } from "@/lib/audit"
import { db, profiles } from "@/lib/db"
import { AuthError, requireMentorAccess } from "@/lib/utils/auth"
import { assertMenteeAccess } from "@/lib/utils/mentor-scope"
import { streamPrivateResume, usableLinkedinPdfPathname } from "@/lib/utils/resume-access"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

/** PDF do LinkedIn que o mentorado enviou em Minhas Mentorias. */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const actor = await requireMentorAccess()
    const { id } = await params
    await assertMenteeAccess(actor, id)

    const [mentee] = await db
      .select({ role: profiles.role, linkedinPdfUrl: profiles.linkedinPdfUrl })
      .from(profiles)
      .where(eq(profiles.id, id))
      .limit(1)
    const pathname =
      mentee?.role === "mentee" ? usableLinkedinPdfPathname(mentee.linkedinPdfUrl) : null
    if (!pathname) {
      return NextResponse.json({ error: "PDF do LinkedIn nao encontrado" }, { status: 404 })
    }

    await logAuditEvent({
      actorId: actor.id,
      targetUserId: id,
      action: "linkedin_pdf_downloaded",
      route: new URL(request.url).pathname,
      request,
      metadata: { scope: actor.role },
    })

    return streamPrivateResume(pathname, "linkedin.pdf")
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error("[admin/mentees/linkedin-pdf] Error:", error)
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }
}
