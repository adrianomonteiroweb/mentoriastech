import { and, eq, inArray, sql } from "drizzle-orm"
import { communityGroups, db, groupMemberships, profiles } from "@/lib/db"
import { ensureMenteeProfile } from "@/lib/db/mentees"
import { GroupError } from "@/lib/groups/errors"
import type { GroupRequest } from "@/lib/groups/schemas"
import { getGroupAvailability } from "@/lib/groups/status"

/**
 * Registra o pedido e cria o usuário, sem senha, se ele ainda não existir.
 * Retorna false quando já havia pedido em análise ou participação: nada muda.
 */
export async function requestMembership(groupId: string, request: GroupRequest): Promise<boolean> {
  const { name, email, whatsapp, level, format, periods, message } = request
  const profile = await ensureMenteeProfile({ email, fullName: name, whatsapp })

  const values = { name, whatsapp, level, format, periods, message: message || null }
  const now = new Date()
  const saved = await db
    .insert(groupMemberships)
    .values({ ...values, groupId, profileId: profile.id })
    .onConflictDoUpdate({
      target: [groupMemberships.groupId, groupMemberships.profileId],
      set: {
        ...values,
        status: "pending",
        requestedAt: now,
        decidedBy: null,
        decidedAt: null,
        updatedAt: now,
      },
      setWhere: inArray(groupMemberships.status, ["rejected", "left", "removed"]),
    })
    .returning({ id: groupMemberships.id })
  return saved.length > 0
}

type Decision = "approve" | "reject" | "remove"

const DECISIONS = {
  approve: { from: "pending", to: "approved" },
  reject: { from: "pending", to: "rejected" },
  remove: { from: "approved", to: "removed" },
} as const

/** Aplica a decisão do responsável e devolve quem deve ser avisado. */
export async function decideMembership(params: {
  groupId: string
  membershipId: string
  decision: Decision
  actorId: string
}) {
  const { groupId, membershipId, decision, actorId } = params
  const { from, to } = DECISIONS[decision]
  const now = new Date()

  // O driver não tem transação interativa. O batch trava o grupo e só depois
  // conta os membros: duas aprovações ao mesmo tempo não passam do máximo.
  const [, updated] = await db.batch([
    db
      .select({ id: communityGroups.id })
      .from(communityGroups)
      .where(eq(communityGroups.id, groupId))
      .for("update"),
    db
      .update(groupMemberships)
      .set({ status: to, decidedBy: actorId, decidedAt: now, updatedAt: now })
      .where(
        and(
          eq(groupMemberships.id, membershipId),
          eq(groupMemberships.groupId, groupId),
          eq(groupMemberships.status, from),
          decision === "approve"
            ? sql`(select count(*) from group_memberships m where m.group_id = ${groupId}::uuid and m.status = 'approved')
                < (select g.max_members from community_groups g where g.id = ${groupId}::uuid)`
            : undefined,
        ),
      )
      .returning({ profileId: groupMemberships.profileId, name: groupMemberships.name }),
  ])

  if (!updated[0]) {
    const [current] = await db
      .select({ status: groupMemberships.status })
      .from(groupMemberships)
      .where(and(eq(groupMemberships.id, membershipId), eq(groupMemberships.groupId, groupId)))
      .limit(1)
    if (!current) throw new GroupError("Pedido não encontrado", 404)
    if (current.status !== from) {
      throw new GroupError("Este pedido já foi atualizado. Recarregue a página.", 409)
    }
    throw new GroupError("As vagas do grupo estão preenchidas. Aumente o máximo para aprovar.", 409)
  }

  const [profile] = await db
    .select({ email: profiles.email, passwordHash: profiles.passwordHash })
    .from(profiles)
    .where(eq(profiles.id, updated[0].profileId))
    .limit(1)
  return {
    profileId: updated[0].profileId,
    name: updated[0].name,
    email: profile.email,
    hasPassword: Boolean(profile.passwordHash),
  }
}

/** O próprio membro sai do grupo ou desiste do pedido. */
export async function leaveGroup(membershipId: string, email: string) {
  const [profile] = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(eq(profiles.email, email.trim().toLowerCase()))
    .limit(1)
  if (!profile) throw new GroupError("Participação não encontrada", 404)

  const [left] = await db
    .update(groupMemberships)
    .set({ status: "left", updatedAt: new Date() })
    .where(
      and(
        eq(groupMemberships.id, membershipId),
        eq(groupMemberships.profileId, profile.id),
        inArray(groupMemberships.status, ["pending", "approved"]),
      ),
    )
    .returning({ groupId: groupMemberships.groupId })
  if (!left) throw new GroupError("Participação não encontrada", 404)
  return { profileId: profile.id, groupId: left.groupId }
}

/** Grupo que aceita pedidos agora; erro com o motivo quando não aceita. */
export async function getGroupForRequest(groupId: string) {
  const [group] = await db
    .select({
      id: communityGroups.id,
      name: communityGroups.name,
      status: communityGroups.status,
      maxMembers: communityGroups.maxMembers,
      responsibleId: communityGroups.responsibleId,
    })
    .from(communityGroups)
    .where(eq(communityGroups.id, groupId))
    .limit(1)
  if (!group || group.status === "draft" || group.status === "archived") {
    throw new GroupError("Grupo não encontrado", 404)
  }

  const availability = getGroupAvailability({
    ...group,
    memberCount: await countMembers(groupId),
  })
  if (!availability.isOpen) {
    throw new GroupError(`Este grupo está fechado: ${availability.detail}.`, 409)
  }
  return group
}

export async function countMembers(groupId: string): Promise<number> {
  return db.$count(
    groupMemberships,
    and(eq(groupMemberships.groupId, groupId), eq(groupMemberships.status, "approved")),
  )
}
