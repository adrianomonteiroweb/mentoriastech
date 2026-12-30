import { z } from "zod"

const topicExtraSchema = z.object({
  id: z.string().min(1).max(64),
  label: z.string().min(1).max(200),
  type: z.enum(["text", "textarea", "link", "select", "file"]),
  placeholder: z.string().max(200).optional(),
  required: z.boolean().optional(),
  options: z.array(z.string().min(1).max(200)).optional(),
  accept: z.string().max(200).optional(),
  maxSizeMb: z.number().positive().max(50).optional(),
})

const fields = {
  name: z.string().trim().min(2, "O nome deve ter pelo menos 2 caracteres").max(120),
  description: z.string().trim().max(600, "A descrição deve ter até 600 caracteres"),
  track: z.enum(["carreira", "tecnico"], { message: "Escolha a frente do tema" }),
  requires_materials: z.boolean(),
  extras: z.array(topicExtraSchema).nullable(),
}

export const createTopicSchema = z.object({
  name: fields.name,
  description: fields.description.optional(),
  track: fields.track,
  requires_materials: fields.requires_materials.optional(),
  extras: fields.extras.optional(),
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
