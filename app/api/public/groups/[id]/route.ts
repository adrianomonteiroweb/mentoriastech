import { GroupError } from "@/lib/groups/errors"
import { updateGroup } from "@/lib/groups/groups"
import { parseBody, publicRead, publicWrite, resolveGroupId, toApiGroup } from "@/lib/groups/public-api"
import { listPublicGroups } from "@/lib/groups/queries"
import { publicGroupUpdateSchema } from "@/lib/groups/schemas"

export const dynamic = "force-dynamic"

type Params = { id: string }

export const GET = publicRead<Params>(async (_request, { id }) => {
  const group = (await listPublicGroups()).find((item) => item.id === id || item.slug === id)
  if (!group) throw new GroupError("Grupo não encontrado", 404)
  return toApiGroup(group)
})

/** Edita, abre (`open`), fecha (`closed`) ou arquiva (`archived`). */
export const PATCH = publicWrite<Params>("group.update", async (request, { id }) => {
  const groupId = await resolveGroupId(id)
  const changes = await parseBody(request, publicGroupUpdateSchema)
  await updateGroup(groupId, changes)
  return { id: groupId, updated: Object.keys(changes) }
})
