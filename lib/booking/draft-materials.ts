import { and, count, eq, isNull, or } from "drizzle-orm"
import { z } from "zod"
import { bookingDrafts, db, opportunityResumes, profiles, type BookingDraft } from "@/lib/db"
import { BookingRequestError } from "@/lib/booking/drafts"
import { MAX_MATERIALS_RESUME_SIZE } from "@/lib/booking/materials-rules"
import { githubLinkSchema, linkedinLinkSchema, portfolioLinkSchema } from "@/lib/utils/links"
import { addMenteeResume } from "@/lib/utils/mentee-resume"
import { validateUploadedFile } from "@/lib/utils/upload"

const MAX_RESUMES = 30

const linksSchema = z.object({
  linkedin: linkedinLinkSchema,
  github: githubLinkSchema,
  portfolio: portfolioLinkSchema,
})

const LINK_COLUMNS = [
  { field: "linkedin", column: "linkedinUrl" },
  { field: "github", column: "githubUrl" },
  { field: "portfolio", column: "portfolioUrl" },
] as const

function textField(formData: FormData, name: string) {
  const value = formData.get(name)
  return typeof value === "string" ? value : ""
}

/**
 * Salva currículo e links no rascunho. Aceita envio parcial ("terminar depois"):
 * o que é obrigatório só é cobrado no envio final.
 *
 * No perfil nada existente é sobrescrito, porque o e-mail da solicitação não é
 * verificado: links só preenchem campos vazios e o currículo só vira padrão quando
 * não há outro.
 */
export async function saveDraftMaterials({
  draft,
  formData,
  isOwner,
}: {
  draft: BookingDraft
  formData: FormData
  /** Logado em Minhas Mentorias com o e-mail do rascunho: pode usar currículos salvos. */
  isOwner: boolean
}): Promise<BookingDraft> {
  const parsed = linksSchema.safeParse({
    linkedin: textField(formData, "linkedin"),
    github: textField(formData, "github"),
    portfolio: textField(formData, "portfolio"),
  })
  if (!parsed.success) {
    throw new BookingRequestError(parsed.error.errors[0]?.message || "Dados inválidos", 400)
  }
  const links = parsed.data

  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, draft.profileId))
    .limit(1)
  if (!profile) throw new BookingRequestError("Solicitação não encontrada.", 404)
  const isMentee = profile.role === "mentee"

  const resumeField = formData.get("resume")
  const resume = resumeField instanceof File && resumeField.size > 0 ? resumeField : null
  const savedResumeId = textField(formData, "resumeId")
  let resumeId = draft.resumeId

  if (resume) {
    if (resume.size > MAX_MATERIALS_RESUME_SIZE) {
      throw new BookingRequestError("Currículo muito grande. Tamanho máximo: 4 MB.", 413)
    }
    await validateUploadedFile(resume, "resume")

    const [{ total }] = await db
      .select({ total: count() })
      .from(opportunityResumes)
      .where(eq(opportunityResumes.profileId, profile.id))
    if (total >= MAX_RESUMES) {
      throw new BookingRequestError(
        "Limite de currículos atingido. Entre em Minhas Mentorias para usar um currículo já enviado.",
        409,
      )
    }

    const saved = await addMenteeResume({
      file: resume,
      profileId: profile.id,
      makeDefault: isMentee && total === 0 && !profile.resumeUrl,
    })
    resumeId = saved.resume.id
  } else if (savedResumeId && savedResumeId !== draft.resumeId) {
    const [saved] = isOwner
      ? await db
          .select({ id: opportunityResumes.id })
          .from(opportunityResumes)
          .where(
            and(
              eq(opportunityResumes.id, savedResumeId),
              eq(opportunityResumes.profileId, profile.id),
            ),
          )
          .limit(1)
      : []
    if (!saved) throw new BookingRequestError("Currículo não encontrado.", 404)
    resumeId = saved.id
  }

  const [updated] = await db
    .update(bookingDrafts)
    .set({
      resumeId,
      linkedinUrl: links.linkedin,
      githubUrl: links.github,
      portfolioUrl: links.portfolio,
      updatedAt: new Date(),
    })
    .where(eq(bookingDrafts.id, draft.id))
    .returning()
  if (!updated) throw new BookingRequestError("Solicitação não encontrada.", 404)

  if (isMentee) {
    for (const { field, column } of LINK_COLUMNS) {
      const url = links[field]
      if (!url || profile[column]) continue
      await db
        .update(profiles)
        .set({ [column]: url, updatedAt: new Date() })
        .where(
          and(eq(profiles.id, profile.id), or(isNull(profiles[column]), eq(profiles[column], ""))),
        )
    }
  }

  return updated
}
