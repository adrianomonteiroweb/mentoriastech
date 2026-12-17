import { desc, eq } from "drizzle-orm"
import { NextResponse } from "next/server"
import { db, opportunityResumes, profiles } from "@/lib/db"
import { AuthError, requireRole } from "@/lib/utils/auth"
import { assertMenteeAccess } from "@/lib/utils/mentor-scope"
import { usableResumePathname } from "@/lib/utils/mentee-resume"
import { safeProfileResumeHref, usableLinkedinPdfPathname } from "@/lib/utils/resume-access"

/** Lista todos os currículos do mentorado: o padrão do perfil primeiro. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    // Mesma permissão do download em ../resume.
    const actor = await requireRole("admin", "hr", "mentor")
    const { id } = await params
    if (actor.role === "mentor") await assertMenteeAccess(actor, id)

    const [mentee] = await db
      .select({ role: profiles.role, resumeUrl: profiles.resumeUrl, linkedinPdfUrl: profiles.linkedinPdfUrl })
      .from(profiles)
      .where(eq(profiles.id, id))
      .limit(1)
    if (!mentee || mentee.role !== "mentee") {
      return NextResponse.json({ error: "Mentorado nao encontrado" }, { status: 404 })
    }

    const rows = await db
      .select()
      .from(opportunityResumes)
      .where(eq(opportunityResumes.profileId, id))
      .orderBy(desc(opportunityResumes.createdAt))

    const current = usableResumePathname(mentee.resumeUrl)
    const currentRow = rows.find((row) => row.fileUrl === current)

    const others = rows
      .filter((row) => row !== currentRow && usableResumePathname(row.fileUrl))
      .map((row) => ({
        id: row.id,
        resume_id: row.id,
        label: row.label,
        is_default: false,
        created_at: row.createdAt.toISOString(),
        download_url: `/api/admin/mentees/${id}/resume?resumeId=${row.id}`,
      }))

    const data = current
      ? [
          {
            id: "current",
            resume_id: currentRow?.id ?? null,
            label: currentRow?.label || "Currículo",
            is_default: true,
            created_at: currentRow?.createdAt.toISOString() ?? null,
            download_url: safeProfileResumeHref(id, current),
          },
          ...others,
        ]
      : others

    // O PDF do LinkedIn segue a regra da rota de download: RH não tem acesso.
    const linkedinPdfHref =
      actor.role !== "hr" && usableLinkedinPdfPathname(mentee.linkedinPdfUrl)
        ? `/api/admin/mentees/${id}/linkedin-pdf`
        : null

    return NextResponse.json({ data, linkedin_pdf_url: linkedinPdfHref })
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error("[admin/mentees/resumes] Error:", error)
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }
}
