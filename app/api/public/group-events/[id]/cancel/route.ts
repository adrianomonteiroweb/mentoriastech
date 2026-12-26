import { cancelEvent, loadEvent } from "@/lib/groups/events"
import { parseBody, publicWrite } from "@/lib/groups/public-api"
import { publicCancelSchema } from "@/lib/groups/schemas"

export const POST = publicWrite<{ id: string }>("group.event.cancel", async (request, { id }) => {
  const event = await loadEvent(id)
  const { reason } = await parseBody(request, publicCancelSchema)
  await cancelEvent(event, reason)
  return { id: event.id, status: "cancelled" }
})
