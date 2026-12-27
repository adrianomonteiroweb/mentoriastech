import { after } from "next/server"
import { and, asc, eq, gt, isNull, notExists, sql } from "drizzle-orm"
import { z } from "zod"
import { db, groupEvents, groupPlaces } from "@/lib/db"
import { GroupError } from "@/lib/groups/errors"
import { listEventRecipients, notifyEventChanged } from "@/lib/groups/event-notifications"
import { placeColumns } from "@/lib/groups/event-queries"
import type { EventPlace } from "@/lib/groups/place-format"
import type { PlaceInput } from "@/lib/groups/schemas"

export async function listActivePlaces(): Promise<EventPlace[]> {
  return db
    .select(placeColumns)
    .from(groupPlaces)
    .where(isNull(groupPlaces.archivedAt))
    .orderBy(asc(groupPlaces.name), asc(groupPlaces.meetingPoint))
}

/** Para o painel: inclui os arquivados e diz quais já foram usados. */
export async function listAdminPlaces() {
  return db
    .select({
      ...placeColumns,
      isArchived: sql<boolean>`${groupPlaces.archivedAt} is not null`,
      isUsed: sql<boolean>`exists (select 1 from group_events e where e.place_id = group_places.id)`,
    })
    .from(groupPlaces)
    .orderBy(asc(groupPlaces.name), asc(groupPlaces.meetingPoint))
}

/** Só locais ativos podem ser escolhidos para um evento. */
export async function assertActivePlace(placeId: string) {
  const [place] = await db
    .select({ id: groupPlaces.id })
    .from(groupPlaces)
    .where(and(eq(groupPlaces.id, placeId), isNull(groupPlaces.archivedAt)))
    .limit(1)
  if (!place) throw new GroupError("Escolha um local da lista.", 400)
}

async function loadPlace(placeId: string) {
  if (z.string().uuid().safeParse(placeId).success) {
    const [place] = await db.select(placeColumns).from(groupPlaces).where(eq(groupPlaces.id, placeId)).limit(1)
    if (place) return place
  }
  throw new GroupError("Local não encontrado", 404)
}

const toColumns = (input: PlaceInput) => ({
  name: input.name,
  meetingPoint: input.meeting_point,
  address: input.address,
  neighborhood: input.neighborhood,
  mapUrl: input.map_url,
})

export async function createPlace(input: PlaceInput) {
  const [created] = await db.insert(groupPlaces).values(toColumns(input)).returning({ id: groupPlaces.id })
  return created
}

/** Corrige o local em todos os eventos dele e avisa quem já fez check-in nos próximos. */
export async function updatePlace(placeId: string, input: PlaceInput) {
  const current = await loadPlace(placeId)
  const columns = toColumns(input)
  const hasChanged = (Object.keys(columns) as (keyof typeof columns)[]).some(
    (key) => columns[key] !== current[key],
  )
  if (!hasChanged) return

  await db.update(groupPlaces).set({ ...columns, updatedAt: new Date() }).where(eq(groupPlaces.id, placeId))
  const upcoming = await db
    .select()
    .from(groupEvents)
    .where(
      and(
        eq(groupEvents.placeId, placeId),
        isNull(groupEvents.cancelledAt),
        gt(groupEvents.startsAt, sql`now()`),
        // Vencido e ainda sem resultado: pode acabar cancelado.
        sql`(${groupEvents.finalizedAt} is not null or ${groupEvents.checkinClosesAt} > now())`,
      ),
    )
  after(async () => {
    for (const event of upcoming) {
      await notifyEventChanged(event, await listEventRecipients(event.id), false)
    }
  })
}

export async function setPlaceArchived(placeId: string, archived: boolean) {
  await loadPlace(placeId)
  await db
    .update(groupPlaces)
    .set({ archivedAt: archived ? new Date() : null, updatedAt: new Date() })
    .where(eq(groupPlaces.id, placeId))
}

/** Só exclui o que nunca foi usado, para não apagar o histórico dos eventos. */
export async function deletePlace(placeId: string) {
  await loadPlace(placeId)
  const [deleted] = await db
    .delete(groupPlaces)
    .where(
      and(
        eq(groupPlaces.id, placeId),
        notExists(
          db.select({ id: groupEvents.id }).from(groupEvents).where(eq(groupEvents.placeId, groupPlaces.id)),
        ),
      ),
    )
    .returning({ id: groupPlaces.id })
  if (!deleted) throw new GroupError("Este local já foi usado em eventos. Arquive em vez de excluir.", 409)
}
