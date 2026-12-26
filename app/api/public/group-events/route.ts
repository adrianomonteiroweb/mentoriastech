import { GroupError } from "@/lib/groups/errors"
import { listUpcomingEvents } from "@/lib/groups/event-queries"
import { EVENT_STATUS_LABELS } from "@/lib/groups/event-status"
import { createEvents } from "@/lib/groups/events"
import { parseBody, publicRead, publicWrite, resolveGroupId, toApiEvent } from "@/lib/groups/public-api"
import { publicEventCreateSchema } from "@/lib/groups/schemas"
import { settleEvents } from "@/lib/groups/settle-events"

export const dynamic = "force-dynamic"

/** Eventos que ainda não terminaram. Filtros: `group_id` (id ou slug) e `status`. */
export const GET = publicRead(async (request) => {
  const { searchParams } = new URL(request.url)
  const group = searchParams.get("group_id")
  const status = searchParams.get("status")
  if (status && !(status in EVENT_STATUS_LABELS)) {
    throw new GroupError(`status aceita: ${Object.keys(EVENT_STATUS_LABELS).join(", ")}`, 400)
  }

  const groupId = group ? await resolveGroupId(group) : undefined
  if (groupId) await settleEvents({ groupId })
  const events = await listUpcomingEvents(groupId)
  return events.filter((event) => !status || event.status.key === status).map(toApiEvent)
})

export const POST = publicWrite(
  "group.event.create",
  async (request) => {
    const { group_id, repeat_weeks, ...input } = await parseBody(request, publicEventCreateSchema)
    const { ids, skippedHolidays } = await createEvents(group_id, input, repeat_weeks)
    return { ids, skipped_holidays: skippedHolidays }
  },
  201,
)
