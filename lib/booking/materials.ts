import { and, count, eq, isNull, or } from "drizzle-orm"
import { z } from "zod"
import { bookings, db, opportunityResumes, profiles } from "@/lib/db"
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
 * Salva os materiais enviados logo após a solicitação, sem login.
 *
 * Na mentoria fica exatamente o que foi enviado para ela: é o que o mentor
 * escolhido vê. Já no perfil nada existente é sobrescrito, porque o e-mail da
 * solicitação não é verificado: links só preenchem campos vazios de mentorados e
 * o currículo só vira padrão quando não há outro. Retorna os links que não foram
 * para o perfil por esse motivo.
 */
export async function saveBookingMaterials({
  profileId,
  bookingId,
  formData,
}: {
  profileId: string
  bookingId: string | null
  formData: FormData
}) {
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

  if (bookingId) {
    const [booking] = await db
      .select({ id: bookings.id })
      .from(bookings)
      .where(and(eq(bookings.id, bookingId), eq(bookings.menteeId, profileId)))
      .limit(1)
    if (!booking) throw new MaterialsError("Solicitação não encontrada.", 404)
  }

  let resumeId: string | null = null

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

    const saved = await addMenteeResume({
      file: resume,
      profileId,
      makeDefault: isMentee && total === 0 && !profile.resumeUrl,
    })
    resumeId = saved.resume.id
  }

  if (bookingId) {
    // Só os campos enviados: um segundo envio complementa o primeiro.
    await db
      .update(bookings)
      .set({
        ...(links.linkedin && { linkedinUrl: links.linkedin }),
        ...(links.github && { githubUrl: links.github }),
        ...(links.portfolio && { portfolioUrl: links.portfolio }),
        ...(resumeId && { resumeId }),
        updatedAt: new Date(),
      })
      .where(eq(bookings.id, bookingId))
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
