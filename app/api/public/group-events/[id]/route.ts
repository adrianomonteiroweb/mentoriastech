import { GroupError } from "@/lib/groups/errors"
import { getPublicEvent } from "@/lib/groups/event-queries"
import { loadEvent, updateEvent } from "@/lib/groups/events"
import { parseBody, publicRead, publicWrite, toApiEvent } from "@/lib/groups/public-api"
import { publicEventUpdateSchema } from "@/lib/groups/schemas"

export const dynamic = "force-dynamic"

type Params = { id: string }

export const GET = publicRead<Params>(async (_request, { id }) => {
  await loadEvent(id)
  const event = await getPublicEvent(id)
  if (!event) throw new GroupError("Evento não encontrado", 404)
  return toApiEvent(event)
})

export const PATCH = publicWrite<Params>("group.event.update", async (request, { id }) => {
  const event = await loadEvent(id)
  const changes = await parseBody(request, publicEventUpdateSchema)
  await updateEvent(event, changes)
  return { id: event.id, updated: Object.keys(changes) }
})
