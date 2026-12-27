import { z } from "zod"
import {
  GROUP_FORMATS, GROUP_LANGUAGE_CODES, GROUP_LEVELS, GROUP_PERIODS, optionValues,
} from "@/lib/groups/options"
import { requiredWhatsAppSchema } from "@/lib/whatsapp-schema"

export const groupRequestSchema = z.object({
  name: z.string().trim().min(2, "Informe seu nome").max(120, "O nome pode ter até 120 caracteres"),
  email: z.string().trim().toLowerCase().max(200).email("Confira o e-mail"),
  whatsapp: requiredWhatsAppSchema,
  level: z.enum(optionValues(GROUP_LEVELS), { message: "Escolha seu nível" }),
  format: z.enum(optionValues(GROUP_FORMATS), { message: "Escolha como quer participar" }),
  periods: z
    .array(z.enum(optionValues(GROUP_PERIODS)))
    .min(1, "Escolha pelo menos um período")
    .max(GROUP_PERIODS.length),
  message: z.string().trim().max(500, "A mensagem pode ter até 500 caracteres").optional(),
})

export type GroupRequest = z.infer<typeof groupRequestSchema>

export const groupSchema = z.object({
  name: z.string().trim().min(3, "Informe o nome do grupo").max(80, "O nome pode ter até 80 caracteres"),
  language: z.enum(GROUP_LANGUAGE_CODES).nullable(),
  description: z
    .string()
    .trim()
    .min(10, "Descreva o grupo")
    .max(2000, "A descrição pode ter até 2000 caracteres"),
  max_members: z.coerce
    .number({ message: "Informe o máximo de vagas" })
    .int("Informe um número inteiro de vagas")
    .min(1, "Informe pelo menos 1 vaga")
    .max(1000, "O máximo é 1000 vagas"),
  status: z.enum(["draft", "open", "closed", "archived"]),
  whatsapp_invite_url: z
    .string()
    .trim()
    .max(300)
    .regex(/^(https:\/\/chat\.whatsapp\.com\/\S+)?$/, "O convite deve começar com https://chat.whatsapp.com/")
    .transform((value) => value || null),
  responsible_id: z.string().uuid().nullable(),
})

export type GroupInput = z.infer<typeof groupSchema>

const optionalText = (max: number, message: string) =>
  z.string().trim().max(max, message).nullish().transform((value) => value || null)

/** Local de eventos presenciais. Todos os campos aparecem no site. */
export const placeSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome do lugar").max(120, "O nome pode ter até 120 caracteres"),
  meeting_point: optionalText(120, "O ponto de encontro pode ter até 120 caracteres"),
  address: z.string().trim().min(5, "Informe o endereço").max(300, "O endereço pode ter até 300 caracteres"),
  neighborhood: z.string().trim().min(2, "Informe o bairro").max(80, "O bairro pode ter até 80 caracteres"),
  map_url: z
    .string()
    .trim()
    .max(500)
    .regex(/^(https:\/\/\S+)?$/, "O link do mapa deve começar com https://")
    .nullish()
    .transform((value) => value || null),
})

export type PlaceInput = z.infer<typeof placeSchema>

const HAS_LINK = /https?:|www\./i
const isRealDate = (value: string) => {
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value)
}

const count = (message: string) =>
  z.coerce.number({ message }).int(message).min(1, message).max(1000, "O máximo é 1000 participantes")

/** Campos do evento que o painel e a API pública podem gravar. */
const eventFields = {
  title: z.string().trim().min(3, "Informe o tema").max(120, "O tema pode ter até 120 caracteres"),
  description: z
    .string()
    .trim()
    .max(2000, "A descrição pode ter até 2000 caracteres")
    .nullish()
    .transform((value) => value || null),
  format: z.enum(["online", "in_person"], { message: "Escolha online ou presencial" }),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Informe a data")
    .refine(isRealDate, "Confira a data"),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Informe o horário"),
  duration_minutes: z.coerce
    .number({ message: "Informe a duração" })
    .int("Informe a duração em minutos inteiros")
    .min(15, "A duração mínima é de 15 minutos")
    .max(480, "A duração máxima é de 8 horas"),
  min_participants: count("Informe o mínimo de participantes"),
  max_participants: count("Informe o máximo de participantes"),
  /** Local cadastrado. Vazio no presencial é "local a definir". */
  place_id: z
    .string()
    .uuid("Escolha um local da lista")
    .nullish()
    .transform((value) => value ?? null),
}

/** Campos privados: só o painel grava. A API pública os recusa. */
const privateEventFields = {
  meeting_url: z
    .string()
    .trim()
    .max(500)
    .regex(/^(https:\/\/\S+)?$/, "O link da reunião deve começar com https://")
    .nullish()
    .transform((value) => value || null),
}

const repeatWeeks = z.coerce
  .number({ message: "Informe por quantas semanas repetir" })
  .int("Informe um número inteiro de semanas")
  .min(1)
  .max(12, "Repita por até 12 semanas")
  .default(1)

/** Evento completo, já com os valores finais. Toda gravação passa por aqui. */
export const eventSchema = z
  .object({ ...eventFields, ...privateEventFields })
  .refine((event) => event.max_participants >= event.min_participants, {
    path: ["max_participants"],
    message: "O máximo não pode ser menor que o mínimo",
  })
  .refine(
    (event) => {
      const [hours, minutes] = event.time.split(":").map(Number)
      return hours * 60 + minutes + event.duration_minutes < 24 * 60
    },
    { path: ["duration_minutes"], message: "O encontro precisa terminar no mesmo dia" },
  )

export type EventInput = z.infer<typeof eventSchema>

const eventDefaults = {
  duration_minutes: eventFields.duration_minutes.default(60),
  min_participants: eventFields.min_participants.default(3),
}

export const adminEventCreateSchema = z.object({
  ...eventFields,
  ...eventDefaults,
  ...privateEventFields,
  repeat_weeks: repeatWeeks,
})
export const adminEventUpdateSchema = z.object({ ...eventFields, ...privateEventFields }).partial()

/** Sem token, textos com link poderiam levar membros a um site falso. */
function rejectLinks(input: Record<string, unknown>, ctx: z.RefinementCtx) {
  for (const [key, value] of Object.entries(input)) {
    if (typeof value === "string" && HAS_LINK.test(value)) {
      ctx.addIssue({ code: "custom", path: [key], message: `${key} não aceita links` })
    }
  }
}

export const publicEventCreateSchema = z
  .object({ group_id: z.string().uuid(), ...eventFields, ...eventDefaults, repeat_weeks: repeatWeeks })
  .strict()
  .superRefine(rejectLinks)
export const publicEventUpdateSchema = z.object(eventFields).partial().strict().superRefine(rejectLinks)

export const cancelReasonSchema = z
  .string({ message: "Informe o motivo" })
  .trim()
  .min(3, "Informe o motivo")
  .max(200, "O motivo pode ter até 200 caracteres")
export const publicCancelSchema = z
  .object({ reason: cancelReasonSchema })
  .strict()
  .superRefine(rejectLinks)

const publicGroupFields = z.object({
  name: groupSchema.shape.name,
  language: groupSchema.shape.language,
  description: groupSchema.shape.description,
  max_members: groupSchema.shape.max_members,
  status: groupSchema.shape.status,
})
export const publicGroupCreateSchema = publicGroupFields
  .extend({ language: publicGroupFields.shape.language.default(null), status: publicGroupFields.shape.status.default("draft") })
  .strict()
  .superRefine(rejectLinks)
export const publicGroupUpdateSchema = publicGroupFields.partial().strict().superRefine(rejectLinks)
