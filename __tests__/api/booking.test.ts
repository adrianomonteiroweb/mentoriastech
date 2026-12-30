// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({
  topicMentors: {} as Record<string, string[]>,
  sendMail: vi.fn(),
  deleteCalendarEvent: vi.fn(),
}))

vi.mock("@/lib/db", async () => ({
  ...(await import("@/lib/db/schema")),
  db: (await import("../helpers/fake-db")).fake.db,
}))
vi.mock("nodemailer", () => ({
  default: { createTransport: () => ({ sendMail: h.sendMail }) },
}))
vi.mock("@/lib/db/topics", () => ({
  listTopicMentorIds: async (id: string) => h.topicMentors[id] ?? [],
}))
vi.mock("@/lib/utils/auth", () => ({ getDefaultMentorId: async () => DEFAULT_MENTOR }))
vi.mock("@/lib/utils/mentee-access", () => ({ getMenteeAccessSession: async () => null }))
vi.mock("@/lib/google-calendar", () => ({ deleteCalendarEvent: h.deleteCalendarEvent }))

import { POST as submitPOST } from "@/app/api/booking/route"
import { DELETE as draftDELETE, POST as draftPOST } from "@/app/api/booking/draft/route"
import { bookingDrafts, bookings, mentoringSlots, mentoringTopics, profiles } from "@/lib/db/schema"
import { fake } from "../helpers/fake-db"

const MENTOR_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const MENTOR_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const DEFAULT_MENTOR = "dddddddd-dddd-4ddd-8ddd-dddddddddddd"
const SLOT_A = "11111111-1111-4111-8111-111111111111"
const SLOT_B = "22222222-2222-4222-8222-222222222222"
const TOPIC_A = "33333333-3333-4333-8333-333333333333"
const TOPIC_B = "44444444-4444-4444-8444-444444444444"
const TOPIC_SHARED = "77777777-7777-4777-8777-777777777777"
const TOPIC_NOBODY = "88888888-8888-4888-8888-888888888888"
const HOUR = 60 * 60 * 1000

const validBody = {
  name: "Maria Teste",
  email: "maria@test.com",
  whatsapp: "5585999990000",
  day: "Sexta-feira",
  time: "20:00",
  topic: "Carreira em programação",
  originCategory: "linkedin",
}
const choice = {
  mentorId: MENTOR_A,
  slotId: SLOT_A,
  topicId: TOPIC_A,
  sessionDate: "2099-04-10",
}

function call(
  handler: (request: Request) => Promise<Response>,
  token?: string,
  body?: Record<string, unknown>,
) {
  return handler(
    new Request("http://localhost/api/booking", {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: body ? JSON.stringify(body) : undefined,
    }),
  )
}

const saveDraft = (body: Record<string, unknown>, token?: string) => call(draftPOST, token, body)
const drafts = () => fake.rows(bookingDrafts)
const created = () => fake.rows(bookings)

/** Rascunho com currículo e LinkedIn, pronto para enviar. */
async function readyDraft(body: Record<string, unknown> = { ...validBody, ...choice }) {
  const res = await saveDraft(body)
  expect(res.status).toBe(200)
  Object.assign(drafts().at(-1)!, {
    resumeId: "cv-1",
    linkedinUrl: "https://www.linkedin.com/in/maria",
  })
  return (await res.json()).token as string
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, "error").mockImplementation(() => {})
  vi.spyOn(console, "warn").mockImplementation(() => {})
  Object.assign(h.topicMentors, {
    [TOPIC_A]: [MENTOR_A],
    [TOPIC_B]: [MENTOR_B],
    [TOPIC_SHARED]: [MENTOR_A, MENTOR_B],
  })
  process.env.AUTH_SECRET = "test-secret-with-enough-length-32"
  process.env.SMTP_HOST = "smtp.test.com"
  process.env.SMTP_USER = "user@test.com"
  process.env.SMTP_PASS = "password123"
  fake.reset()
  fake.seed(mentoringSlots, [
    { id: SLOT_A, mentorId: MENTOR_A },
    { id: SLOT_B, mentorId: MENTOR_B },
  ])
  fake.seed(profiles, [
    { id: MENTOR_A, role: "mentor", email: "mentor@test.com", fullName: "Mentor" },
  ])
})

describe("POST /api/booking/draft", () => {
  it.each(["name", "email", "whatsapp", "day", "time", "topic", "originCategory"])(
    "returns 400 when %s is missing",
    async (field) => {
      const body: Record<string, unknown> = { ...validBody }
      delete body[field]
      expect((await saveDraft(body)).status).toBe(400)
      expect(drafts()).toHaveLength(0)
    },
  )

  it.each([
    ["slot of another mentor", { slotId: SLOT_B }, /Horario/],
    ["topic of another mentor", { topicId: TOPIC_B }, /Tema/],
    ["topic nobody offers", { topicId: TOPIC_NOBODY }, /nao esta mais disponivel/],
    ["slot and topic of different mentors", { mentorId: undefined, topicId: TOPIC_B }, /Tema/],
    ["unknown stage", { menteeStage: "senior" }, /./],
    ["goal over 200 characters", { menteeGoal: "a".repeat(201) }, /200/],
  ])("returns 400 for %s", async (_case, extra, message) => {
    const res = await saveDraft({ ...validBody, ...choice, ...extra })
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(message)
    expect(drafts()).toHaveLength(0)
  })

  it.each([
    ["the chosen mentor", { mentorId: MENTOR_B, slotId: SLOT_B, topicId: TOPIC_SHARED }, MENTOR_B],
    ["the slot's mentor", { slotId: SLOT_B }, MENTOR_B],
    ["the default mentor", {}, DEFAULT_MENTOR],
  ])("uses %s", async (_case, extra, mentorId) => {
    expect((await saveDraft({ ...validBody, ...extra })).status).toBe(200)
    expect(drafts()[0].mentorId).toBe(mentorId)
  })

  it("reserva o horário por 24h só para quem começou", async () => {
    const before = Date.now()
    const { token } = await (await saveDraft({ ...validBody, ...choice })).json()
    const hold = (drafts()[0].holdUntil as Date).getTime()
    expect(hold - before).toBeGreaterThanOrEqual(24 * HOUR)
    expect(hold - before).toBeLessThan(24 * HOUR + 60_000)

    const other = { ...validBody, ...choice, email: "joao@test.com" }
    const blocked = await saveDraft(other)
    expect(blocked.status).toBe(409)
    expect((await blocked.json()).code).toBe("slot_taken")
    expect((await saveDraft({ ...validBody, ...choice }, token)).status).toBe(200)

    drafts()[0].holdUntil = new Date(Date.now() - 1000)
    expect((await saveDraft(other)).status).toBe(200)
  })

  it("salvar de novo o mesmo horário não renova a reserva", async () => {
    const { token } = await (await saveDraft({ ...validBody, ...choice })).json()
    const hold = new Date(Date.now() + HOUR)
    drafts()[0].holdUntil = hold

    await saveDraft({ ...validBody, ...choice, menteeGoal: "Mudei" }, token)

    expect(drafts()).toHaveLength(1)
    expect(drafts()[0].holdUntil).toEqual(hold)
  })

  it("sem o token, não altera o rascunho que já existe para o e-mail", async () => {
    await saveDraft({ ...validBody, ...choice, menteeGoal: "Original" })
    await saveDraft({ ...validBody, ...choice, menteeGoal: "Outra pessoa" })

    expect(drafts()).toHaveLength(2)
    expect(drafts()[0].answers).toMatchObject({ menteeGoal: "Original" })
    // Só o mais recente segura horário.
    expect(drafts()[0].holdUntil).toBeNull()
  })

  it("descartar apaga o rascunho e exige o token", async () => {
    const { token } = await (await saveDraft({ ...validBody, ...choice })).json()
    expect((await call(draftDELETE)).status).toBe(401)
    expect(drafts()).toHaveLength(1)
    expect((await call(draftDELETE, token)).status).toBe(200)
    expect(drafts()).toHaveLength(0)
  })
})

describe("POST /api/booking", () => {
  it.each([
    ["currículo", { resumeId: null }],
    ["LinkedIn", { linkedinUrl: null }],
  ])("não envia sem %s", async (name, missing) => {
    const token = await readyDraft()
    Object.assign(drafts()[0], missing)

    const res = await call(submitPOST, token)

    expect(res.status).toBe(400)
    expect(await res.json()).toMatchObject({
      code: "materials",
      error: expect.stringContaining(name),
    })
    expect(created()).toHaveLength(0)
    expect(h.sendMail).not.toHaveBeenCalled()
  })

  it("cria a mentoria, avisa o mentor e consome o rascunho", async () => {
    const token = await readyDraft({
      ...validBody,
      ...choice,
      menteeStage: "buscando",
      menteeGoal: "Treinar entrevista",
    })

    expect((await call(submitPOST, token)).status).toBe(200)

    expect(created()).toHaveLength(1)
    expect(created()[0]).toMatchObject({
      mentorId: MENTOR_A,
      guestName: "Maria Teste",
      guestEmail: "maria@test.com",
      slotId: SLOT_A,
      topicId: TOPIC_A,
      sessionDate: "2099-04-10",
      startTime: "20:00:00",
      status: "pending",
      menteeStage: "buscando",
      menteeGoal: "Treinar entrevista",
      resumeId: "cv-1",
      linkedinUrl: "https://www.linkedin.com/in/maria",
      requestedAt: expect.any(Date),
    })
    expect(h.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({ to: "mentor@test.com", replyTo: "maria@test.com" }),
    )
    const { html } = h.sendMail.mock.calls[0][0]
    expect(html).toContain("Buscando oportunidade")
    expect(html).toContain("Treinar entrevista")

    // Clique repetido não cria outra.
    expect((await call(submitPOST, token)).status).toBe(401)
    expect(created()).toHaveLength(1)
  })

  describe("com a configuração do tema", () => {
    const level = { id: "nivel", label: "Nível", type: "text", required: true }
    const configure = (requiresMaterials: boolean, extras: unknown = null) =>
      fake.seed(mentoringTopics, [{ id: TOPIC_A, requiresMaterials, extras }])
    /** Rascunho sem currículo nem links. */
    const bareDraft = async (extra: Record<string, unknown> = {}) =>
      (await (await saveDraft({ ...validBody, ...choice, ...extra })).json()).token as string

    it("envia sem currículo e LinkedIn quando o tema não pede", async () => {
      configure(false)
      expect((await call(submitPOST, await bareDraft())).status).toBe(200)
      expect(created()[0]).toMatchObject({ resumeId: undefined, topicContext: null })
    })

    it("não envia sem as respostas obrigatórias", async () => {
      configure(false, [level])
      const res = await call(submitPOST, await bareDraft({ topicContext: { nivel: "  " } }))

      expect(res.status).toBe(400)
      expect(await res.json()).toMatchObject({
        code: "extras",
        error: expect.stringContaining("Nível"),
      })
      expect(created()).toHaveLength(0)
    })

    it("leva à mentoria só as respostas de campos do tema", async () => {
      configure(false, [level, { id: "meta", label: "Meta", type: "text", required: false }])
      const token = await bareDraft({ topicContext: { nivel: "Básico", removido: "x" } })

      expect((await call(submitPOST, token)).status).toBe(200)
      expect(created()[0].topicContext).toEqual({ nivel: "Básico" })
    })

    it("vale o painel, não o catálogo do código", async () => {
      configure(true)
      const token = await bareDraft({ topic: "Desenvolvimento com IA" })
      expect((await (await call(submitPOST, token)).json()).code).toBe("materials")
    })
  })

  it("devolve 409 e mantém o rascunho se o horário foi ocupado", async () => {
    const token = await readyDraft()
    fake.seed(bookings, [
      {
        id: "outra",
        menteeId: "joao",
        mentorId: MENTOR_A,
        sessionDate: "2099-04-10",
        startTime: "20:00:00",
        status: "scheduled",
        bookingType: "free",
      },
    ])

    const res = await call(submitPOST, token)

    expect(res.status).toBe(409)
    expect((await res.json()).code).toBe("slot_taken")
    expect(drafts()).toHaveLength(1)
  })

  it("still succeeds when SMTP is not configured", async () => {
    delete process.env.SMTP_HOST
    expect((await call(submitPOST, await readyDraft())).status).toBe(200)
    expect(h.sendMail).not.toHaveBeenCalled()
  })

  it("repetir o tema cancela a solicitação anterior, que continua contando no limite", async () => {
    await call(submitPOST, await readyDraft())
    created()[0].googleEventId = "evento-1"

    await call(submitPOST, await readyDraft({ ...validBody, ...choice, time: "21:00" }))

    expect(created().map((row) => row.status)).toEqual(["cancelled", "pending"])
    expect(h.deleteCalendarEvent).toHaveBeenCalledWith({ mentorId: MENTOR_A, eventId: "evento-1" })

    await call(submitPOST, await readyDraft({ ...validBody, ...choice, time: "22:00" }))
    const fourth = await saveDraft({ ...validBody, ...choice, time: "19:00" })
    expect(fourth.status).toBe(403)
    expect(await fourth.json()).toMatchObject({
      code: "limit",
      error: expect.stringContaining("a partir de 01/"),
    })
  })
})
