import type { Page, Request } from "@playwright/test"
import type { TopicExtra } from "../lib/booking/topic-extras"

export const ANA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
export const BRUNO = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"

export interface TopicFixture {
  id: string
  name: string
  requires_materials: boolean
  extras: TopicExtra[] | null
  mentors?: { id: string; name: string }[]
}

interface Reply {
  status: number
  body: unknown
}

const slot = (slotId: string, mentorId: string, startTime: string) => ({
  id: `${slotId}_2099-04-10`,
  slotId,
  dayOfWeek: 5,
  dayName: "Sexta-feira",
  startTime,
  slotType: "free",
  date: "2099-04-10",
  bookings: [],
  isAvailable: true,
  mentorId,
})

/**
 * Responde às APIs da solicitação dentro do navegador. O formato de /api/topics é o
 * mesmo do servidor: um item por mentor, com a configuração feita no painel.
 */
export async function mockBookingApi(page: Page, topics: TopicFixture[]) {
  const requests: Request[] = []
  const submitReplies: Reply[] = []

  await page.route("**/api/**", async (route) => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    const reply = (body: unknown, status = 200) => route.fulfill({ status, json: body })
    requests.push(request)

    const details = {
      holdUntil: "2099-04-10T20:00:00.000Z",
      materials: { resumeId: null, resumeName: "", linkedin: "", github: "", portfolio: "" },
      topicContext: {},
      savedResumes: [],
    }

    switch (path) {
      case "/api/topics":
        return reply({
          topics: topics.flatMap(({ mentors = [{ id: ANA, name: "Ana Souza" }], ...topic }) =>
            mentors.map((mentor) => ({
              ...topic,
              category: "free",
              description: null,
              track: "tecnico",
              mentor_id: mentor.id,
              mentor_name: mentor.name,
              mentor_avatar_url: null,
            })),
          ),
        })
      case "/api/schedule":
        return reply({
          schedule: [
            slot("11111111-1111-4111-8111-111111111111", ANA, "20:00"),
            slot("22222222-2222-4222-8222-222222222222", BRUNO, "09:00"),
          ],
        })
      case "/api/paid-mentorships":
        return reply({ data: [] })
      case "/api/auth/me":
        return reply({ user: null })
      case "/api/booking/draft":
        return reply({ token: "token-e2e", ...details })
      case "/api/booking/draft/materials":
        return reply({ missing: [], ...details })
      case "/api/booking/draft/extras-file":
        return reply({ url: "https://blob.test/booking-extras/redacao.pdf" })
      case "/api/booking": {
        const next = submitReplies.shift() ?? { status: 200, body: { success: true } }
        return reply(next.body, next.status)
      }
      default:
        // Contagem de visitas e afins: nada chega ao servidor.
        return reply({})
    }
  })

  const sentTo = (path: string) =>
    requests.filter((request) => new URL(request.url()).pathname === path)

  return {
    sentTo,
    lastDraft: () => sentTo("/api/booking/draft").at(-1)?.postDataJSON(),
    /** Resposta do próximo envio final; depois volta a aceitar. */
    rejectNextSubmit: (status: number, body: unknown) => submitReplies.push({ status, body }),
  }
}
