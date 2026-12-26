import { eq } from "drizzle-orm"
import { communityGroups, db } from "@/lib/db"
import { GroupError } from "@/lib/groups/errors"
import { countMembers } from "@/lib/groups/memberships"
import { revalidateGroupPages } from "@/lib/groups/revalidate"
import type { GroupInput } from "@/lib/groups/schemas"
import { slugify } from "@/lib/groups/slug"

type CreateInput = Omit<GroupInput, "whatsapp_invite_url" | "responsible_id"> &
  Partial<Pick<GroupInput, "whatsapp_invite_url" | "responsible_id">>

export async function createGroup(input: CreateInput) {
  const slug = slugify(input.name)
  // "eventos" é uma rota de /grupos.
  if (!slug || slug === "eventos") throw new GroupError("Escolha outro nome para o grupo", 400)

  const [created] = await db
    .insert(communityGroups)
    .values({ slug, ...toColumns(input), name: input.name, description: input.description, maxMembers: input.max_members })
    .onConflictDoNothing({ target: communityGroups.slug })
    .returning({ id: communityGroups.id, slug: communityGroups.slug })
  if (!created) throw new GroupError("Já existe um grupo com este nome", 409)
  revalidateGroupPages()
  return created
}

/** Altera só os campos enviados. */
export async function updateGroup(groupId: string, changes: Partial<GroupInput>) {
  if (changes.max_members !== undefined) {
    const members = await countMembers(groupId)
    if (changes.max_members < members) {
      throw new GroupError(`O grupo já tem ${members} membros. O máximo não pode ser menor.`, 400)
    }
  }
  await db
    .update(communityGroups)
    .set({ ...toColumns(changes), updatedAt: new Date() })
    .where(eq(communityGroups.id, groupId))
  revalidateGroupPages()
}

/** O Drizzle ignora `undefined`: campo não enviado fica como está. */
function toColumns(input: Partial<GroupInput>) {
  return {
    name: input.name,
    language: input.language,
    description: input.description,
    maxMembers: input.max_members,
    status: input.status,
    whatsappInviteUrl: input.whatsapp_invite_url,
    responsibleId: input.responsible_id,
  }
}
