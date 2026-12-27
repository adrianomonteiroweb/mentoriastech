import { eq } from "drizzle-orm"
import { communityGroups, db, groupEvents, groupPlaces, type GroupEvent } from "@/lib/db"
import { sendEmail } from "@/lib/email"
import { groupEventCancelledEmail, groupEventChangedEmail, groupEventConfirmedEmail } from "@/lib/email-templates"
import { listCheckins, placeColumns, type EventRecipient } from "@/lib/groups/event-queries"
import { formatEventDate } from "@/lib/groups/event-time"
import { formatPlace, PLACE_PENDING } from "@/lib/groups/place-format"
import { SITE_URL } from "@/lib/site"

async function describeEvent(event: GroupEvent) {
  const [group] = await db
    .select({ name: communityGroups.name })
    .from(communityGroups)
    .where(eq(communityGroups.id, event.groupId))
    .limit(1)
  const [place] = event.placeId
    ? await db.select(placeColumns).from(groupPlaces).where(eq(groupPlaces.id, event.placeId)).limit(1)
    : []
  return {
    title: event.title,
    groupName: group?.name ?? "",
    when: `${formatEventDate(event.startsAt)} (horário de Fortaleza)`,
    where: event.format === "online" ? null : place ? formatPlace(place) : PLACE_PENDING,
    link: `${SITE_URL}/grupos/eventos/${event.id}`,
  }
}

async function sendToAll(
  recipients: EventRecipient[],
  build: (name: string) => { subject: string; html: string },
) {
  // Um por vez: o servidor de e-mail limita conexões simultâneas.
  for (const { name, email } of recipients) await sendEmail({ to: email, ...build(name) })
}

export const listEventRecipients = (eventId: string) => listCheckins(eq(groupEvents.id, eventId))

/**
 * Reúne os dados do aviso de confirmado ou cancelado e devolve o envio.
 * Separado porque, na exclusão, o envio acontece quando os dados já não existem.
 */
export async function prepareEventResult(event: GroupEvent): Promise<() => Promise<void>> {
  const recipients = await listEventRecipients(event.id)
  const details = await describeEvent(event)
  return () =>
    sendToAll(recipients, (name) =>
      event.cancelledAt
        ? groupEventCancelledEmail({ ...details, name, reason: event.cancelReason ?? "" })
        : groupEventConfirmedEmail({ ...details, name, meetingUrl: event.meetingUrl }),
    )
}

/** Avisa quem fez check-in que o evento foi confirmado ou cancelado. */
export async function notifyEventResult(event: GroupEvent) {
  try {
    const send = await prepareEventResult(event)
    await send()
  } catch (error) {
    console.error("[groups/notify] Falha ao avisar o resultado:", error)
  }
}

/** `needsCheckin`: a data ou a modalidade mudou, e os check-ins foram zerados. */
export async function notifyEventChanged(
  event: GroupEvent,
  recipients: EventRecipient[],
  needsCheckin: boolean,
) {
  try {
    if (recipients.length === 0) return
    const details = await describeEvent(event)
    await sendToAll(recipients, (name) =>
      groupEventChangedEmail({ ...details, name, needsCheckin }),
    )
  } catch (error) {
    console.error("[groups/notify] Falha ao avisar a mudança:", error)
  }
}
