import { and, count, eq, isNull, or } from "drizzle-orm"
import { z } from "zod"
import { db, opportunityResumes, profiles } from "@/lib/db"
import { MAX_MATERIALS_RESUME_SIZE } from "@/lib/booking/materials-rules"
import { githubLinkSchema, linkedinLinkSchema, portfolioLinkSchema } from "@/lib/utils/links"
import { addMenteeResume } from "@/lib/utils/mentee-resume"
import { validateUploadedFile } from "@/lib/utils/upload"

const MAX_RESUMES = 10

export class MaterialsError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
    this.name = "MaterialsError"
  }
}

const linksSchema = z.object({
  linkedin: linkedinLinkSchema,
  github: githubLinkSchema,
  portfolio: portfolioLinkSchema,
})

const LINK_COLUMNS = [
  { field: "linkedin", column: "linkedinUrl", label: "LinkedIn" },
  { field: "github", column: "githubUrl", label: "GitHub" },
  { field: "portfolio", column: "portfolioUrl", label: "Portfólio" },
] as const

function textField(formData: FormData, name: string) {
  const value = formData.get(name)
  return typeof value === "string" ? value : ""
}

/**
 * Salva no perfil os materiais enviados logo após a solicitação, sem login.
 *
 * O e-mail da solicitação não é verificado, então nada existente é sobrescrito:
 * links só preenchem campos vazios de mentorados e o currículo só vira padrão
 * quando não há outro. Retorna os links que não foram salvos por esse motivo.
 */
export async function saveProfileMaterials(profileId: string, formData: FormData) {
  const parsed = linksSchema.safeParse({
    linkedin: textField(formData, "linkedin"),
    github: textField(formData, "github"),
    portfolio: textField(formData, "portfolio"),
  })
  if (!parsed.success) {
    throw new MaterialsError(parsed.error.errors[0]?.message || "Dados inválidos", 400)
  }
  const links = parsed.data

  const resumeField = formData.get("resume")
  const resume = resumeField instanceof File && resumeField.size > 0 ? resumeField : null

  if (!resume && !links.linkedin && !links.github && !links.portfolio) {
    throw new MaterialsError("Envie ao menos um material.", 400)
  }

  const [profile] = await db
    .select()
    .from(profiles)
    .where(eq(profiles.id, profileId))
    .limit(1)
  if (!profile) throw new MaterialsError("Solicitação não encontrada.", 404)
  const isMentee = profile.role === "mentee"

  // Currículo primeiro: se falhar, nada foi salvo e o reenvio é seguro.
  if (resume) {
    if (resume.size > MAX_MATERIALS_RESUME_SIZE) {
      throw new MaterialsError("Currículo muito grande. Tamanho máximo: 4 MB.", 413)
    }
    await validateUploadedFile(resume, "resume")

    const [{ total }] = await db
      .select({ total: count() })
      .from(opportunityResumes)
      .where(eq(opportunityResumes.profileId, profileId))
    if (total >= MAX_RESUMES) {
      throw new MaterialsError(
        "Limite de currículos atingido. Gerencie seus currículos em Minhas Mentorias.",
        409,
      )
    }

    await addMenteeResume({
      file: resume,
      profileId,
      makeDefault: isMentee && total === 0 && !profile.resumeUrl,
    })
  }

  const skippedLinks: string[] = []
  for (const { field, column, label } of LINK_COLUMNS) {
    const url = links[field]
    if (!url || profile[column] === url) continue

    const updated = isMentee
      ? await db
          .update(profiles)
          .set({ [column]: url, updatedAt: new Date() })
          .where(
            and(
              eq(profiles.id, profileId),
              or(isNull(profiles[column]), eq(profiles[column], "")),
            ),
          )
          .returning({ id: profiles.id })
      : []
    if (updated.length === 0) skippedLinks.push(label)
  }

  return { skippedLinks }
}
