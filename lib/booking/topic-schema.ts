import { z } from "zod"

const fields = {
  name: z.string().trim().min(2, "O nome deve ter pelo menos 2 caracteres").max(120),
  description: z.string().trim().max(600, "A descrição deve ter até 600 caracteres"),
  track: z.enum(["carreira", "tecnico"], { message: "Escolha a frente do tema" }),
}

export const createTopicSchema = z.object({
  name: fields.name,
  description: fields.description.optional(),
  track: fields.track,
})

export const updateTopicSchema = z
  .object({ ...fields, is_active: z.boolean() })
  .partial()
  .refine((data) => Object.keys(data).length > 0, "Nada para alterar")

export const selectTopicSchema = z.object({
  selected: z.boolean(),
  /** Só o admin escolhe por outro mentor. */
  mentor_id: z.string().uuid().optional(),
})
