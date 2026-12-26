import { GroupError } from "@/lib/groups/errors"
import { closeCheckin, loadEvent, openCheckin } from "@/lib/groups/events"
import { publicWrite } from "@/lib/groups/public-api"

/** `open` abre o check-in agora; `close` encerra, confirma ou cancela o evento. */
export const POST = publicWrite<{ id: string; action: string }>(
  "group.event.check_in",
  async (_request, { id, action }) => {
    if (action !== "open" && action !== "close") throw new GroupError("Ação não encontrada", 404)
    const event = await loadEvent(id)
    await (action === "open" ? openCheckin(event) : closeCheckin(event))
    return { id: event.id, check_in: action }
  },
)
