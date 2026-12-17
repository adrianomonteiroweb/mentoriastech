// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest"

const MENTOR_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const MENTOR_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const DEFAULT_MENTOR = "dddddddd-dddd-4ddd-8ddd-dddddddddddd"
const SLOT_A = "11111111-1111-4111-8111-111111111111"
const SLOT_B = "22222222-2222-4222-8222-222222222222"
const TOPIC_A = "33333333-3333-4333-8333-333333333333"
const TOPIC_B = "44444444-4444-4444-8444-444444444444"
const TOPIC_SHARED = "77777777-7777-4777-8777-777777777777"
const TOPIC_NOBODY = "88888888-8888-4888-8888-888888888888"

const mocks = vi.hoisted(() => {
  const slotMentors: Record<string, string> = {}
  const topicMentors: Record<string, string[]> = {}
  const insertValues = vi.fn(() => ({ returning: async () => [{ id: "booking-1" }] }))
  const sendMail = vi.fn().mockResolvedValue({ messageId: "test-id" })

  type Cond = { col?: string; val?: unknown }
  function lookup(table: { __t: string }, cond: Cond) {
    if (table.__t === "slots") {
      const mentorId = slotMentors[cond.val as string]
      return mentorId ? [{ mentorId }] : []
    }
    if (table.__t === "profiles") {
      return [{ email: "mentor@test.com", fullName: "Mentor" }]
    }
    return []
  }

  const db = {
    select: vi.fn(() => ({
      from: (table: { __t: string }) => ({
        where: (cond: Cond) => ({
          limit: async () => lookup(table, cond),
          orderBy: () => ({ limit: async () => [] }),
        }),
      }),
    })),
    insert: vi.fn(() => ({ values: insertValues })),
    delete: vi.fn(() => ({ where: vi.fn().mockResolvedValue(undefined) })),
  }

  return { db, slotMentors, topicMentors, insertValues, sendMail }
})

vi.mock("nodemailer", () => ({
  default: {
    createTransport: vi.fn(() => ({ sendMail: mocks.sendMail })),
  },
}))

vi.mock("drizzle-orm", () => ({
  eq: (col: string, val: unknown) => ({ col, val }),
  and: (...conds: unknown[]) => ({ and: conds }),
  not: (cond: unknown) => ({ not: cond }),
  inArray: (col: string, vals: unknown[]) => ({ col, vals }),
  desc: (col: string) => ({ desc: col }),
}))

vi.mock("@/lib/db", () => ({
  db: mocks.db,
  bookings: { __t: "bookings", menteeId: "b.menteeId", topicId: "b.topicId", status: "b.status", guestEmail: "b.guestEmail", createdAt: "b.createdAt", guestName: "b.guestName", guestWhatsapp: "b.guestWhatsapp" },
  profiles: { __t: "profiles", id: "p.id", email: "p.email", fullName: "p.fullName" },
  mentoringSlots: { __t: "slots", id: "s.id", mentorId: "s.mentorId" },
}))

vi.mock("@/lib/db/topics", () => ({
  listTopicMentorIds: async (id: string) => mocks.topicMentors[id] ?? [],
}))

vi.mock("@/lib/db/booking-conflicts", () => ({
  hasBookingConflict: vi.fn().mockResolvedValue(false),
  normalizeBookingTime: (time: string) => (time.length === 5 ? `${time}:00` : time),
}))

vi.mock("@/lib/db/mentees", () => ({
  ensureMenteeProfile: vi.fn().mockResolvedValue({ id: "mentee-1" }),
}))

vi.mock("@/lib/utils/auth", () => ({
  getDefaultMentorId: vi.fn().mockResolvedValue("dddddddd-dddd-4ddd-8ddd-dddddddddddd"),
}))

import { POST } from "@/app/api/booking/route"
import { verifyBookingMaterialsToken } from "@/lib/auth/booking-materials-token"
import { hasBookingConflict } from "@/lib/db/booking-conflicts"

function makeRequest(body: Record<string, unknown>) {
  return new Request("http://localhost/api/booking", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

const validBody = {
  name: "Maria Teste",
  email: "maria@test.com",
  whatsapp: "5585999990000",
  day: "Sexta-feira",
  time: "20:00",
  topic: "Carreira em programação",
  originCategory: "linkedin",
}

describe("POST /api/booking", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.spyOn(console, "error").mockImplementation(() => {})
    vi.spyOn(console, "warn").mockImplementation(() => {})
    Object.assign(mocks.slotMentors, { [SLOT_A]: MENTOR_A, [SLOT_B]: MENTOR_B })
    Object.assign(mocks.topicMentors, {
      [TOPIC_A]: [MENTOR_A],
      [TOPIC_B]: [MENTOR_B],
      [TOPIC_SHARED]: [MENTOR_A, MENTOR_B],
    })
    process.env.AUTH_SECRET = "test-secret-with-enough-length-32"
    process.env.SMTP_HOST = "smtp.test.com"
    process.env.SMTP_PORT = "587"
    process.env.SMTP_USER = "user@test.com"
    process.env.SMTP_PASS = "password123"
  })

  it.each(["name", "email", "whatsapp", "day", "time", "topic", "originCategory"])(
    "returns 400 when %s is missing",
    async (field) => {
      const body: Record<string, unknown> = { ...validBody }
      delete body[field]
      const res = await POST(makeRequest(body))
      expect(res.status).toBe(400)
      expect(mocks.insertValues).not.toHaveBeenCalled()
    },
  )

  it("returns 400 when the slot belongs to another mentor", async () => {
    const res = await POST(
      makeRequest({ ...validBody, mentorId: MENTOR_A, slotId: SLOT_B, topicId: TOPIC_A }),
    )
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/Horario/)
    expect(mocks.insertValues).not.toHaveBeenCalled()
  })

  it("returns 400 when the topic belongs to another mentor", async () => {
    const res = await POST(
      makeRequest({ ...validBody, mentorId: MENTOR_A, slotId: SLOT_A, topicId: TOPIC_B }),
    )
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/Tema/)
    expect(mocks.insertValues).not.toHaveBeenCalled()
  })

  it("accepts a topic offered by several mentors with any of them", async () => {
    const res = await POST(
      makeRequest({ ...validBody, mentorId: MENTOR_B, slotId: SLOT_B, topicId: TOPIC_SHARED }),
    )
    expect(res.status).toBe(200)
    expect(mocks.insertValues).toHaveBeenCalledWith(
      expect.objectContaining({ mentorId: MENTOR_B, topicId: TOPIC_SHARED }),
    )
  })

  it("returns 400 when nobody offers the topic anymore", async () => {
    const res = await POST(
      makeRequest({ ...validBody, mentorId: MENTOR_A, slotId: SLOT_A, topicId: TOPIC_NOBODY }),
    )
    expect(res.status).toBe(400)
    expect((await res.json()).error).toMatch(/nao esta mais disponivel/)
    expect(mocks.insertValues).not.toHaveBeenCalled()
  })

  it("returns 400 when slot and topic belong to different mentors without mentorId", async () => {
    const res = await POST(makeRequest({ ...validBody, slotId: SLOT_A, topicId: TOPIC_B }))
    expect(res.status).toBe(400)
  })

  it("saves the booking for the chosen mentor", async () => {
    const res = await POST(
      makeRequest({
        ...validBody,
        mentorId: MENTOR_B,
        slotId: SLOT_B,
        topicId: TOPIC_B,
        sessionDate: "2026-04-10",
      }),
    )
    expect(res.status).toBe(200)
    const { success, materialsToken } = await res.json()
    expect(success).toBe(true)
    // O token autoriza o envio de materiais só desta mentoria e deste perfil.
    expect(await verifyBookingMaterialsToken(materialsToken)).toEqual({
      profileId: "mentee-1",
      bookingId: "booking-1",
    })
    expect(hasBookingConflict).toHaveBeenCalledWith(
      expect.objectContaining({ mentorId: MENTOR_B, sessionDate: "2026-04-10" }),
    )
    expect(mocks.insertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        mentorId: MENTOR_B,
        menteeId: "mentee-1",
        guestName: "Maria Teste",
        guestEmail: "maria@test.com",
        slotId: SLOT_B,
        topicId: TOPIC_B,
        sessionDate: "2026-04-10",
        startTime: "20:00:00",
        status: "pending",
      }),
    )
  })

  it("saves stage and goal and sends them to the mentor", async () => {
    const res = await POST(
      makeRequest({ ...validBody, menteeStage: "buscando", menteeGoal: "Treinar entrevista" }),
    )
    expect(res.status).toBe(200)
    expect(mocks.insertValues).toHaveBeenCalledWith(
      expect.objectContaining({ menteeStage: "buscando", menteeGoal: "Treinar entrevista" }),
    )
    const html = mocks.sendMail.mock.calls[0][0].html
    expect(html).toContain("Buscando oportunidade")
    expect(html).toContain("Treinar entrevista")
  })

  it.each([
    ["an unknown stage", { menteeStage: "senior" }],
    ["a goal over 200 characters", { menteeGoal: "a".repeat(201) }],
  ])("returns 400 for %s", async (_case, extra) => {
    const res = await POST(makeRequest({ ...validBody, ...extra }))
    expect(res.status).toBe(400)
    expect(mocks.insertValues).not.toHaveBeenCalled()
  })

  it("derives the mentor from the slot when mentorId is missing", async () => {
    const res = await POST(makeRequest({ ...validBody, slotId: SLOT_B }))
    expect(res.status).toBe(200)
    expect(mocks.insertValues).toHaveBeenCalledWith(
      expect.objectContaining({ mentorId: MENTOR_B, slotId: SLOT_B }),
    )
  })

  it("falls back to the default mentor without mentorId and slot", async () => {
    const res = await POST(makeRequest(validBody))
    expect(res.status).toBe(200)
    expect(mocks.insertValues).toHaveBeenCalledWith(
      expect.objectContaining({ mentorId: DEFAULT_MENTOR }),
    )
  })

  it("returns 409 when the time is already taken", async () => {
    vi.mocked(hasBookingConflict).mockResolvedValueOnce(true)
    const res = await POST(makeRequest({ ...validBody, mentorId: MENTOR_A, slotId: SLOT_A }))
    expect(res.status).toBe(409)
  })

  it("sends the notification email to the mentor", async () => {
    await POST(makeRequest({ ...validBody, mentorId: MENTOR_A, slotId: SLOT_A }))
    expect(mocks.sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: "mentor@test.com",
        replyTo: "maria@test.com",
      }),
    )
  })

  it("still succeeds when SMTP is not configured", async () => {
    delete process.env.SMTP_HOST
    const res = await POST(makeRequest(validBody))
    expect(res.status).toBe(200)
    expect(mocks.sendMail).not.toHaveBeenCalled()
  })
})
