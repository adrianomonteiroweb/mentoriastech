import { eq } from "drizzle-orm"
import { NextResponse } from "next/server"
import { z } from "zod"
import { db, profiles } from "@/lib/db"
import { logAuditEvent } from "@/lib/audit"
import { requireMenteeAccess } from "@/lib/utils/mentee-access"
import { githubLinkSchema, linkedinLinkSchema, portfolioLinkSchema } from "@/lib/utils/links"
import { deleteFile, uploadPrivateLinkedinPdf, UploadError } from "@/lib/utils/upload"
import {
  ensureProfileForMenteeEmail,
  getProfileByEmail,
} from "@/lib/utils/mentee-resume"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

const updateSchema = z.object({
  linkedin_url: linkedinLinkSchema.optional(),
  github_url: githubLinkSchema.optional(),
  portfolio_url: portfolioLinkSchema.optional(),
})

function usableLinkedinPdfPathname(url: string | null | undefined): string | null {
  if (!url) return null
  if (!url.startsWith("private/linkedin/")) return null
  return url
}

export async function GET() {
  try {
    const session = await requireMenteeAccess()
    const profile = await getProfileByEmail(session.email)
    const hasLinkedinPdf = Boolean(usableLinkedinPdfPathname(profile?.linkedinPdfUrl))
    return NextResponse.json({
      hasLinkedinPdf,
      linkedin_url: profile?.linkedinUrl || "",
      github_url: profile?.githubUrl || "",
      portfolio_url: profile?.portfolioUrl || "",
    })
  } catch (error) {
    const status = (error as { status?: number }).status || 500
    const message = (error as Error).message || "Erro interno"
    return NextResponse.json({ error: message }, { status })
  }
}

export async function PUT(request: Request) {
  try {
    const session = await requireMenteeAccess()
    const body = await request.json()
    const parsed = updateSchema.safeParse(body)

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.errors[0]?.message || "Dados invalidos" },
        { status: 400 },
      )
    }

    const profile = await ensureProfileForMenteeEmail(session.email)

    // Campos ausentes (undefined) são ignorados pelo Drizzle; null limpa o link.
    const [updated] = await db
      .update(profiles)
      .set({
        linkedinUrl: parsed.data.linkedin_url,
        githubUrl: parsed.data.github_url,
        portfolioUrl: parsed.data.portfolio_url,
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, profile.id))
      .returning()

    await logAuditEvent({
      actorId: profile.id,
      targetUserId: profile.id,
      action: "profile_links_updated_minhas_mentorias",
      route: new URL(request.url).pathname,
      request,
      metadata: { fields: Object.keys(parsed.data) },
    })

    return NextResponse.json({
      linkedin_url: updated?.linkedinUrl || "",
      github_url: updated?.githubUrl || "",
      portfolio_url: updated?.portfolioUrl || "",
    })
  } catch (error) {
    const status = (error as { status?: number }).status || 500
    const message = (error as Error).message || "Erro interno"
    return NextResponse.json({ error: message }, { status })
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireMenteeAccess()

    const formData = await request.formData()
    const file = formData.get("file") as File | null
    if (!file) {
      return NextResponse.json({ error: "Arquivo não enviado" }, { status: 400 })
    }

    const profile = await ensureProfileForMenteeEmail(session.email)
    const previous = profile.linkedinPdfUrl || null
    const result = await uploadPrivateLinkedinPdf(file, profile.id)

    await db
      .update(profiles)
      .set({ linkedinPdfUrl: result.pathname, updatedAt: new Date() })
      .where(eq(profiles.id, profile.id))

    if (previous && previous !== result.pathname) {
      await deleteFile(previous)
    }

    await logAuditEvent({
      actorId: profile.id,
      targetUserId: profile.id,
      action: "linkedin_pdf_uploaded_minhas_mentorias",
      route: new URL(request.url).pathname,
      request,
      metadata: { size: result.size, replaced: Boolean(previous) },
    })

    return NextResponse.json({ hasLinkedinPdf: true, size: result.size })
  } catch (error) {
    if (error instanceof UploadError) {
      return NextResponse.json({ error: error.message }, { status: error.status })
    }
    const status = (error as { status?: number }).status || 500
    const message = (error as Error).message || "Erro interno"
    return NextResponse.json({ error: message }, { status })
  }
}
