import { createGroup } from "@/lib/groups/groups"
import { parseBody, publicRead, publicWrite, toApiGroup } from "@/lib/groups/public-api"
import { listPublicGroups } from "@/lib/groups/queries"
import { publicGroupCreateSchema } from "@/lib/groups/schemas"

export const dynamic = "force-dynamic"

export const GET = publicRead(async () => (await listPublicGroups()).map(toApiGroup))

/** Nasce como rascunho, a menos que `status` diga outra coisa. */
export const POST = publicWrite(
  "group.create",
  async (request) => {
    const input = await parseBody(request, publicGroupCreateSchema)
    const { id, slug } = await createGroup(input)
    return { id, slug, status: input.status }
  },
  201,
)
