import { and, asc, desc, eq, inArray, sql } from "drizzle-orm"
import { communityGroups, db, groupMemberships, profiles } from "@/lib/db"
import type { GroupLanguage } from "@/lib/groups/options"
import { getGroupAvailability, type GroupAvailability, type GroupStatus, type MembershipStatus } from "@/lib/groups/status"

const memberCount = sql<number>`(count(*) filter (where ${groupMemberships.status} = 'approved'))::int`
const pendingCount = sql<number>`(count(*) filter (where ${groupMemberships.status} = 'pending'))::int`

/** Dados públicos do grupo. NUNCA incluir convite do WhatsApp nem dados de membros. */
export interface PublicGroup {
  id: string
  slug: string
  name: string
  language: GroupLanguage | null
  description: string
  status: GroupStatus
  maxMembers: number
  memberCount: number
  availability: GroupAvailability
}

async function selectPublicGroups(slug?: string): Promise<PublicGroup[]> {
  const rows = await db
    .select({
      id: communityGroups.id,
      slug: communityGroups.slug,
      name: communityGroups.name,
      language: communityGroups.language,
      description: communityGroups.description,
      maxMembers: communityGroups.maxMembers,
      status: communityGroups.status,
      memberCount,
    })
    .from(communityGroups)
    .leftJoin(groupMemberships, eq(groupMemberships.groupId, communityGroups.id))
    .where(
      and(
        inArray(communityGroups.status, ["open", "closed"]),
        slug === undefined ? undefined : eq(communityGroups.slug, slug),
      ),
    )
    .groupBy(communityGroups.id)
    .orderBy(asc(communityGroups.createdAt), asc(communityGroups.name))

  return rows.map((group) => ({ ...group, availability: getGroupAvailability(group) }))
}

export async function listPublicGroups(): Promise<PublicGroup[]> {
  return selectPublicGroups()
}

export async function getPublicGroup(slug: string): Promise<PublicGroup | null> {
  const [group] = await selectPublicGroups(slug)
  return group ?? null
}

/** Grupos para o painel. Com `responsibleId`, só os desse mentor. */
export async function listAdminGroups(responsibleId?: string) {
  return db
    .select({
      id: communityGroups.id,
      name: communityGroups.name,
      status: communityGroups.status,
      maxMembers: communityGroups.maxMembers,
      responsibleName: profiles.fullName,
      memberCount,
      pendingCount,
    })
    .from(communityGroups)
    .leftJoin(groupMemberships, eq(groupMemberships.groupId, communityGroups.id))
    .leftJoin(profiles, eq(profiles.id, communityGroups.responsibleId))
    .where(responsibleId ? eq(communityGroups.responsibleId, responsibleId) : undefined)
    .groupBy(communityGroups.id, profiles.fullName)
    .orderBy(asc(communityGroups.createdAt), asc(communityGroups.name))
}

export async function listGroupMemberships(groupId: string) {
  return db
    .select({
      id: groupMemberships.id,
      profileId: groupMemberships.profileId,
      name: groupMemberships.name,
      email: profiles.email,
      whatsapp: groupMemberships.whatsapp,
      level: groupMemberships.level,
      format: groupMemberships.format,
      periods: groupMemberships.periods,
      message: groupMemberships.message,
      status: groupMemberships.status,
      requestedAt: groupMemberships.requestedAt,
    })
    .from(groupMemberships)
    .innerJoin(profiles, eq(profiles.id, groupMemberships.profileId))
    .where(
      and(
        eq(groupMemberships.groupId, groupId),
        inArray(groupMemberships.status, ["pending", "approved"]),
      ),
    )
    .orderBy(asc(groupMemberships.requestedAt))
}

export interface MemberGroup {
  id: string
  status: MembershipStatus
  groupName: string
  groupSlug: string
  language: GroupLanguage | null
  /** Só vem preenchido para quem foi aprovado. */
  whatsappInviteUrl: string | null
}

/** Participações e pedidos em aberto de quem está logado em Minhas Mentorias. */
export async function listMemberGroups(email: string): Promise<MemberGroup[]> {
  const rows = await db
    .select({
      id: groupMemberships.id,
      status: groupMemberships.status,
      groupName: communityGroups.name,
      groupSlug: communityGroups.slug,
      language: communityGroups.language,
      whatsappInviteUrl: communityGroups.whatsappInviteUrl,
    })
    .from(groupMemberships)
    .innerJoin(communityGroups, eq(communityGroups.id, groupMemberships.groupId))
    .innerJoin(profiles, eq(profiles.id, groupMemberships.profileId))
    .where(
      and(
        eq(profiles.email, email.trim().toLowerCase()),
        inArray(groupMemberships.status, ["pending", "approved"]),
        inArray(communityGroups.status, ["open", "closed"]),
      ),
    )
    .orderBy(desc(groupMemberships.requestedAt))

  return rows.map((row) => ({
    ...row,
    whatsappInviteUrl: row.status === "approved" ? row.whatsappInviteUrl : null,
  }))
}
