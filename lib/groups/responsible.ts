import { and, asc, eq, inArray } from "drizzle-orm"
import { db, profiles } from "@/lib/db"
import { GroupError } from "@/lib/groups/errors"

const isMentorAccount = inArray(profiles.role, ["admin", "mentor"])

export async function listResponsibleOptions() {
  const rows = await db
    .select({ id: profiles.id, name: profiles.fullName })
    .from(profiles)
    .where(isMentorAccount)
    .orderBy(asc(profiles.fullName))
  return rows.map((row) => ({ id: row.id, name: row.name?.trim() || "Mentor" }))
}

/** O responsável precisa ser um mentor ou admin cadastrado. */
export async function assertResponsible(id: string | null) {
  if (!id) return
  const [mentor] = await db
    .select({ id: profiles.id })
    .from(profiles)
    .where(and(eq(profiles.id, id), isMentorAccount))
    .limit(1)
  if (!mentor) throw new GroupError("Escolha um mentor cadastrado como responsável", 400)
}
