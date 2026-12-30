import { z } from "zod"
import { MENTEE_GOAL_MAX_LENGTH, STAGE_VALUES } from "@/lib/booking/topic-catalog"
import { optionalWhatsAppSchema } from "@/lib/whatsapp-schema"

export const ORIGIN_LABELS = {
  linkedin: "LinkedIn",
  google: "Pesquisa no Google",
  ia: "IA (ChatGPT, Gemini, etc.)",
  palestra: "Palestra",
  indicacao: "Indicação",
  instagram: "Instagram",
  evento: "Evento",
} as const

/** Respostas do wizard de mentoria gratuita, guardadas no rascunho até o envio. */
export const bookingAnswersSchema = z
  .object({
    name: z.string().trim().max(200).optional(),
    email: z.string().trim().toLowerCase().email("Email invalido"),
    whatsapp: optionalWhatsAppSchema,
    day: z.string().min(1, "Dia e obrigatorio").max(40),
    time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, "Horario e obrigatorio"),
    topic: z.string().min(1, "Tema e obrigatorio").max(300),
    slotId: z.string().max(100).optional(),
    topicId: z.string().max(300).optional(),
    sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data invalida").optional(),
    isReturningMentee: z.boolean().optional(),
    originCategory: z
      .enum(["linkedin", "google", "ia", "palestra", "indicacao", "instagram", "evento"])
      .optional(),
    originDescription: z.string().trim().max(500).optional(),
    mentorId: z.string().uuid().optional(),
    // Triagem do wizard
    menteeStage: z.enum(STAGE_VALUES).optional(),
    menteeGoal: z
      .string()
      .trim()
      .max(MENTEE_GOAL_MAX_LENGTH, "Resuma seu objetivo em ate 200 caracteres")
      .optional(),
    // Respostas dos campos extras configurados pelo admin para o tema
    topicContext: z.record(z.string(), z.string().max(2000)).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.isReturningMentee) return
    const missing = !data.name
      ? "Nome e obrigatorio"
      : !data.whatsapp
        ? "WhatsApp e obrigatorio"
        : !data.originCategory
          ? "Informe onde conheceu a mentoria"
          : null
    if (missing) ctx.addIssue({ code: z.ZodIssueCode.custom, message: missing })
  })

export type BookingAnswers = z.infer<typeof bookingAnswersSchema>
