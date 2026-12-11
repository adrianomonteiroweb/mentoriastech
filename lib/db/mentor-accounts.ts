import bcrypt from "bcryptjs"
import { and, count, eq, inArray } from "drizzle-orm"
import { z } from "zod"
import {
  bookings,
  db,
  mentoringSlots,
  mentoringTopics,
  paidMentorships,
  profiles,
  userRoles,
} from "@/lib/db"
import { AuthError } from "@/lib/utils/auth"

// Gestão de contas de mentores feita pelo admin em /admin/mentors.

const BCRYPT_ROUNDS = 12

export const passwordSchema = z.string().min(8, "A senha deve ter pelo menos 8 caracteres").max(128)

export const createMentorSchema = z.object({
  full_name: z.string().trim().min(2, "Nome deve ter pelo menos 2 caracteres"),
  email: z.string().trim().toLowerCase().email("Email invalido"),
  // Obrigatória para conta nova; opcional ao promover um perfil existente.
  password: passwordSchema.optional(),
})

export const updateMentorSchema = z
  .object({
    full_name: z.string().trim().min(2).optional(),
    bio: z.string().max(500).optional(),
    linkedin_url: z.string().url().optional().or(z.literal("")),
    password: passwordSchema.optional(),
    active: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: "Nada para atualizar" })

export interface MentorAccount {
  id: string
  name: string
  email: string
  role: "admin" | "mentor"
  avatar_url: string | null
  bio: string | null
  linkedin_url: string | null
  topics_count: number
  bookings_count: number
}

async function setRole(profileId: string, role: "mentor" | "mentee", assignedBy: string) {
  await db.update(profiles).set({ role, updatedAt: new Date() }).where(eq(profiles.id, profileId))
  await db
    .insert(userRoles)
    .values({ userId: profileId, role, assignedBy })
    .onConflictDoUpdate({
      target: userRoles.userId,
      set: { role, assignedBy, assignedAt: new Date() },
    })
}

export async function listMentorAccounts(): Promise<MentorAccount[]> {
  const rows = await db
    .select({
      id: profiles.id,
      fullName: profiles.fullName,
      email: profiles.email,
      role: profiles.role,
      avatarUrl: profiles.avatarUrl,
      bio: profiles.bio,
      linkedinUrl: profiles.linkedinUrl,
    })
    .from(profiles)
    .where(inArray(profiles.role, ["admin", "mentor"]))

  const ids = rows.map((r) => r.id)
  const [topicCounts, bookingCounts] = ids.length
    ? await Promise.all([
        db
          .select({ mentorId: mentoringTopics.mentorId, total: count() })
          .from(mentoringTopics)
          .where(and(inArray(mentoringTopics.mentorId, ids), eq(mentoringTopics.isActive, true)))
          .groupBy(mentoringTopics.mentorId),
        db
          .select({ mentorId: bookings.mentorId, total: count() })
          .from(bookings)
          .where(inArray(bookings.mentorId, ids))
          .groupBy(bookings.mentorId),
      ])
    : [[], []]

  const topicsBy = new Map(topicCounts.map((t) => [t.mentorId, Number(t.total)]))
  const bookingsBy = new Map(bookingCounts.map((b) => [b.mentorId, Number(b.total)]))

  return rows.map((r) => ({
    id: r.id,
    name: r.fullName || r.email,
    email: r.email,
    role: r.role as "admin" | "mentor",
    avatar_url: r.avatarUrl,
    bio: r.bio,
    linkedin_url: r.linkedinUrl,
    topics_count: topicsBy.get(r.id) ?? 0,
    bookings_count: bookingsBy.get(r.id) ?? 0,
  }))
}

/**
 * Cria uma conta de mentor ou promove um perfil existente de mentorado.
 * Retorna `created: false` quando o perfil já existia e foi promovido.
 */
export async function createOrPromoteMentor(
  input: z.infer<typeof createMentorSchema>,
  adminId: string,
): Promise<{ id: string; created: boolean }> {
  const [existing] = await db
    .select({ id: profiles.id, role: profiles.role, passwordHash: profiles.passwordHash })
    .from(profiles)
    .where(eq(profiles.email, input.email))
    .limit(1)

  if (existing) {
    if (existing.role !== "mentee") {
      throw new AuthError(`Este email ja esta cadastrado com o perfil "${existing.role}".`, 409)
    }

    const update: Partial<typeof profiles.$inferInsert> = { updatedAt: new Date() }
    if (input.password) update.passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS)
    else if (!existing.passwordHash) {
      throw new AuthError("Defina uma senha: este perfil ainda nao tem senha de acesso.", 400)
    }
    await db.update(profiles).set(update).where(eq(profiles.id, existing.id))
    await setRole(existing.id, "mentor", adminId)
    return { id: existing.id, created: false }
  }

  if (!input.password) {
    throw new AuthError("Senha obrigatoria para criar a conta.", 400)
  }

  const [created] = await db
    .insert(profiles)
    .values({
      email: input.email,
      fullName: input.full_name,
      role: "mentor",
      passwordHash: await bcrypt.hash(input.password, BCRYPT_ROUNDS),
    })
    .returning({ id: profiles.id })

  await db
    .insert(userRoles)
    .values({ userId: created.id, role: "mentor", assignedBy: adminId })
    .onConflictDoNothing()

  // Mentorias pagas pré-cadastradas para este email passam a ser dele.
  await db
    .update(paidMentorships)
    .set({ mentorId: created.id, updatedAt: new Date() })
    .where(eq(paidMentorships.mentorEmail, input.email))

  return { id: created.id, created: true }
}

/**
 * Atualiza dados, senha e status de um mentor. Desativar rebaixa a conta para
 * mentorado e tira do ar os temas, horários e mentorias pagas dele (o histórico
 * de agendamentos é mantido). Reativar devolve o role de mentor.
 */
export async function updateMentorAccount(
  targetId: string,
  input: z.infer<typeof updateMentorSchema>,
  adminId: string,
): Promise<void> {
  if (targetId === adminId) {
    throw new AuthError("Use a pagina Perfil para alterar sua propria conta.", 400)
  }

  const [target] = await db
    .select({ id: profiles.id, role: profiles.role })
    .from(profiles)
    .where(eq(profiles.id, targetId))
    .limit(1)

  // Mentor desativado volta a ser "mentee"; active: true o reativa.
  const reactivating = input.active === true && target?.role === "mentee"
  if (!target || (target.role !== "mentor" && !reactivating)) {
    throw new AuthError("Mentor nao encontrado", 404)
  }

  const update: Partial<typeof profiles.$inferInsert> = { updatedAt: new Date() }
  if (input.full_name !== undefined) update.fullName = input.full_name
  if (input.bio !== undefined) update.bio = input.bio || null
  if (input.linkedin_url !== undefined) update.linkedinUrl = input.linkedin_url || null
  if (input.password) update.passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS)
  await db.update(profiles).set(update).where(eq(profiles.id, targetId))

  if (input.active === false && target.role === "mentor") {
    await setRole(targetId, "mentee", adminId)
    await db.update(mentoringTopics).set({ isActive: false }).where(eq(mentoringTopics.mentorId, targetId))
    await db.update(mentoringSlots).set({ isActive: false }).where(eq(mentoringSlots.mentorId, targetId))
    await db
      .update(paidMentorships)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(paidMentorships.mentorId, targetId))
  } else if (reactivating) {
    await setRole(targetId, "mentor", adminId)
  }
}
