import { desc, eq } from "drizzle-orm"
import { NextResponse } from "next/server"
import { db, opportunityResumes, profiles } from "@/lib/db"
import { AuthError, requireRole } from "@/lib/utils/auth"
import { usableResumePathname } from "@/lib/utils/mentee-resume"
import { safeProfileResumeHref } from "@/lib/utils/resume-access"

/** Lista todos os currículos do mentorado: o padrão do perfil primeiro. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    // Mesma permissão do download em ../resume.
    await requireRole("admin", "hr")
    const { id } = await params

    const [mentee] = await db
      .select({ role: profiles.role, resumeUrl: profiles.resumeUrl })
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
        label: row.label,
        is_default: false,
        created_at: row.createdAt.toISOString(),
        download_url: `/api/admin/mentees/${id}/resume?resumeId=${row.id}`,
      }))

    const data = current
      ? [
          {
            id: "current",
            label: currentRow?.label || "Currículo",
            is_default: true,
            created_at: currentRow?.createdAt.toISOString() ?? null,
            download_url: safeProfileResumeHref(id, current),
          },
          ...others,
        ]
      : others

    return NextResponse.json({ data })
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    console.error("[admin/mentees/resumes] Error:", error)
    return NextResponse.json({ error: "Erro interno" }, { status: 500 })
  }
}
