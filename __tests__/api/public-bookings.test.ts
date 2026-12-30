import { describe, it, expect, vi, beforeEach } from "vitest"

const { mockRows, mockTotal, joins } = vi.hoisted(() => ({
  mockRows: vi.fn(),
  mockTotal: vi.fn(),
  joins: [] as unknown[],
}))

vi.mock("@/lib/db", () => {
  const tbl = (name: string) => new Proxy({}, { get: (_t, p) => `${name}.${String(p)}` })
  return {
    db: {
      select: vi.fn((fields: Record<string, unknown>) => {
        const isCount = "value" in fields
        const builder = {
          from: () => builder,
          leftJoin: (table: unknown) => {
            joins.push(table)
            return builder
          },
          where: () => (isCount ? Promise.resolve(mockTotal()) : builder),
          orderBy: () => builder,
          limit: () => builder,
          offset: () => Promise.resolve(mockRows()),
        }
        return builder
      }),
    },
    bookings: tbl("bookings"),
    mentoringTopics: tbl("mentoringTopics"),
    profiles: tbl("profiles"),
  }
})

vi.mock("drizzle-orm/pg-core", () => ({
  alias: (_table: unknown, name: string) =>
    new Proxy({}, { get: (_t, p) => `${name}.${String(p)}` }),
}))

const { mockSaveDraft } = vi.hoisted(() => ({ mockSaveDraft: vi.fn() }))
vi.mock("@/lib/booking/drafts", () => ({
  BookingRequestError: class extends Error {
    constructor(
      message: string,
      readonly status: number,
      readonly code?: string,
    ) {
      super(message)
    }
  },
  saveBookingDraft: mockSaveDraft,
  getMissingItems: async () => ["currículo", "LinkedIn"],
}))
vi.mock("@/lib/utils/public-post", async (original) => ({
  ...(await original<object>()),
  enforcePublicPostRateLimit: vi.fn(),
}))

import { GET, POST } from "@/app/api/public/bookings/route"

const MENTOR_ID = "22222222-2222-4222-8222-222222222222"

const baseRow = {
  id: "b1",
  status: "pending",
  bookingType: "free",
  sessionDate: "2026-12-20",
  startTime: "10:00",
  notes: null,
  googleMeetUrl: null,
  createdAt: "2026-12-11T00:00:00Z",
  topicId: "t1",
  topicName: "Carreira",
  menteeName: "Ana",
  guestName: null,
}

async function callGet() {
  const res = await GET(new Request("http://localhost/api/public/bookings"))
  return { status: res.status, body: await res.json() }
}

describe("GET /api/public/bookings", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    joins.length = 0
    mockTotal.mockReturnValue([{ value: 1 }])
  })

  it("retorna o mentor solicitado em cada agendamento", async () => {
    mockRows.mockReturnValue([{ ...baseRow, mentorId: MENTOR_ID, mentorName: "Carla Mentora" }])

    const { status, body } = await callGet()

    expect(status).toBe(200)
    expect(body.data[0].mentor).toEqual({ id: MENTOR_ID, name: "Carla Mentora" })
    expect(body.data[0].mentee_name).toBe("Ana")
  })

  it("retorna mentor null quando o agendamento não tem mentor", async () => {
    mockRows.mockReturnValue([{ ...baseRow, mentorId: null, mentorName: null }])

    const { body } = await callGet()

    expect(body.data[0].mentor).toBeNull()
  })

  it("não expõe email nem WhatsApp do mentor", async () => {
    mockRows.mockReturnValue([{ ...baseRow, mentorId: MENTOR_ID, mentorName: "Carla Mentora" }])

    const { body } = await callGet()

    expect(Object.keys(body.data[0].mentor).sort()).toEqual(["id", "name"])
  })
})

describe("POST /api/public/bookings", () => {
  const post = () =>
    POST(
      new Request("http://localhost/api/public/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "Ana",
          email: "ana@test.com",
          whatsapp: "85999990000",
          day: "Sexta-feira",
          time: "20:00",
          topic: "Carreira",
          origin_category: "linkedin",
        }),
      }),
    )

  it("cria só um rascunho, com o link para enviar currículo e LinkedIn", async () => {
    const holdUntil = new Date("2026-12-21T20:00:00Z")
    mockSaveDraft.mockResolvedValue({ id: "draft-1", holdUntil })

    const res = await post()

    expect(res.status).toBe(201)
    expect(await res.json()).toMatchObject({
      status: "draft",
      missing: ["currículo", "LinkedIn"],
      hold_until: holdUntil.toISOString(),
      continue_url: expect.stringContaining("/minhas-mentorias/solicitacao/draft-1"),
    })
  })

  it("respeita o limite de solicitações", async () => {
    const { BookingRequestError } = await import("@/lib/booking/drafts")
    mockSaveDraft.mockRejectedValue(new BookingRequestError("Limite atingido", 403, "limit"))

    const res = await post()

    expect(res.status).toBe(403)
    expect(await res.json()).toEqual({ error: "Limite atingido", code: "limit" })
  })
})
