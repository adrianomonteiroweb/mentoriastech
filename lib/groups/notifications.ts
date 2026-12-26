import { eq } from "drizzle-orm"
import { createPasswordLink } from "@/lib/auth/mentee-password"
import { db, profiles } from "@/lib/db"
import { sendEmail } from "@/lib/email"
import {
  groupApprovedEmail,
  groupRejectedEmail,
  groupRequestReceivedEmail,
  groupRequestToResponsibleEmail,
} from "@/lib/email-templates"
import { SITE_URL } from "@/lib/site"
import { getDefaultMentorId } from "@/lib/utils/auth"

const MEMBER_PATH = "/minhas-mentorias/grupos"
const ACCESS_LINK_DAYS = 7

export async function notifyNewRequest(params: {
  group: { id: string; name: string; responsibleId: string | null }
  name: string
  email: string
}) {
  const { group, name, email } = params
  const [responsible] = await db
    .select({ email: profiles.email })
    .from(profiles)
    .where(eq(profiles.id, group.responsibleId ?? (await getDefaultMentorId())))
    .limit(1)

  await Promise.all([
    sendEmail({ to: email, ...groupRequestReceivedEmail({ name, groupName: group.name }) }),
    responsible &&
      sendEmail({
        to: responsible.email,
        ...groupRequestToResponsibleEmail({
          name,
          groupName: group.name,
          link: `${SITE_URL}/admin/groups/${group.id}`,
        }),
      }),
  ])
}

/** Quem ainda não tem senha recebe o link para defini-la; quem tem, o link para entrar. */
export async function notifyApproval(params: {
  name: string
  email: string
  hasPassword: boolean
  groupName: string
  requestUrl: string
}): Promise<boolean> {
  const { name, email, hasPassword, groupName, requestUrl } = params
  const link = hasPassword
    ? `${SITE_URL}${MEMBER_PATH}`
    : await createPasswordLink({
        email,
        requestUrl,
        minutesValid: ACCESS_LINK_DAYS * 24 * 60,
        next: MEMBER_PATH,
      })
  return sendEmail({
    to: email,
    ...groupApprovedEmail({
      name,
      groupName,
      link,
      passwordLinkDays: hasPassword ? null : ACCESS_LINK_DAYS,
    }),
  })
}

export async function notifyRejection(params: { name: string; email: string; groupName: string }) {
  const { email, ...content } = params
  return sendEmail({ to: email, ...groupRejectedEmail(content) })
}
