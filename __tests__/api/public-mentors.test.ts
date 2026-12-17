import { describe, it, expect, vi, beforeEach } from "vitest"

const mocks = vi.hoisted(() => {
  // Query builder "thenable": from/where/orderBy encadeiam e o await resolve as linhas.
  function chain(rows: unknown[]) {
    const promise = Promise.resolve(rows)
    const builder: Record<string, unknown> = {
      from: () => builder,
      innerJoin: () => builder,
      where: () => builder,
      orderBy: () => builder,
      then: promise.then.bind(promise),
      catch: promise.catch.bind(promise),
    }
    return builder
  }
  const queue: unknown[][] = []
  const db = { select: vi.fn(() => chain(queue.shift() ?? [])) }
  return { db, queue }
})

vi.mock("@/lib/db", () => ({
  db: mocks.db,
  profiles: { id: "p.id", role: "p.role", fullName: "p.fullName", avatarUrl: "p.avatarUrl", bio: "p.bio", linkedinUrl: "p.linkedinUrl" },
  mentorTopics: {},
  mentoringTopics: {},
  mentoringSlots: {},
  bookings: {},
  paidMentorships: { id: "pm.id", title: "pm.title", mentorId: "pm.mentorId", isActive: "pm.isActive", sortOrder: "pm.sortOrder" },
}))

import { GET } from "@/app/api/mentors/route"
import { buildPublicMentors } from "@/lib/db/public-mentors"

// Linhas com colunas privadas a mais: nada disso pode sair na resposta.
const profileRows = [
  { id: "m2", role: "mentor", fullName: "Bruno Lima", avatarUrl: null, bio: "Dev backend", linkedinUrl: null, email: "bruno@private.com", whatsapp: "5585999990000" },
  { id: "m1", role: "admin", fullName: "Ana Souza", avatarUrl: "https://x/a.png", bio: "Tech lead", linkedinUrl: "https://linkedin.com/in/ana", email: "ana@private.com", whatsapp: "5585988880000" },
  { id: "m3", role: "mentor", fullName: "Sem Temas", avatarUrl: null, bio: null, linkedinUrl: null, email: "x@private.com", whatsapp: "1" },
  { id: "m4", role: "mentee", fullName: "Mentorado", avatarUrl: null, bio: null, linkedinUrl: null, email: "y@private.com", whatsapp: "2" },
]
const topicRows = [
  { id: "t1", name: "Carreira", description: "Desc", mentorId: "m1", track: "carreira" as const, sortOrder: 2 },
  { id: "t2", name: "Backend", description: null, mentorId: "m2" },
  { id: "t3", name: "Mentee topic", description: null, mentorId: "m4" },
]
const paidRows = [{ id: "p1", title: "Mentoria intensiva", mentorId: "m1", mentorEmail: "ana@private.com" }]

// listOfferedTopics devolve { topic, mentorId } por mentor que atende.
const offeredRows = topicRows.map(({ mentorId, ...topic }) => ({ topic, mentorId }))

describe("GET /api/mentors", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.queue.length = 0
  })

  it("returns mentors with topics and paid mentorships, admin first", async () => {
    mocks.queue.push(profileRows, offeredRows, paidRows)
    const res = await GET()
    expect(res.status).toBe(200)
    const { mentors } = await res.json()

    expect(mentors).toEqual([
      {
        id: "m1",
        name: "Ana Souza",
        avatar_url: "https://x/a.png",
        bio: "Tech lead",
        linkedin_url: "https://linkedin.com/in/ana",
        topics: [{ id: "t1", name: "Carreira", description: "Desc", track: "carreira", sort_order: 2 }],
        paid: [{ id: "p1", title: "Mentoria intensiva" }],
        instagram_url: null,
        availableDays: [],
        nextAvailableDate: null,
      },
      {
        id: "m2",
        name: "Bruno Lima",
        avatar_url: null,
        bio: "Dev backend",
        linkedin_url: null,
        topics: [{ id: "t2", name: "Backend", description: null, track: null, sort_order: 0 }],
        paid: [],
        instagram_url: null,
        availableDays: [],
        nextAvailableDate: null,
      },
    ])
  })

  it("never exposes email or whatsapp", async () => {
    mocks.queue.push(profileRows, offeredRows, paidRows)
    const res = await GET()
    const raw = await res.text()
    expect(raw).not.toMatch(/email/i)
    expect(raw).not.toMatch(/whatsapp/i)
    expect(raw).not.toContain("@private.com")
    expect(raw).not.toContain("5585")
  })

  it("returns 500 when the database fails", async () => {
    mocks.db.select.mockImplementationOnce(() => {
      throw new Error("db down")
    })
    vi.spyOn(console, "error").mockImplementation(() => {})
    const res = await GET()
    expect(res.status).toBe(500)
  })
})

describe("buildPublicMentors", () => {
  it("skips mentors without active topics or paid mentorships", () => {
    const result = buildPublicMentors(profileRows, topicRows, [])
    expect(result.map((m) => m.id)).toEqual(["m1", "m2"])
  })

  it("skips profiles that are not admin or mentor", () => {
    const result = buildPublicMentors(profileRows, topicRows, paidRows)
    expect(result.find((m) => m.id === "m4")).toBeUndefined()
  })

  it("includes a mentor that only has paid mentorships", () => {
    const result = buildPublicMentors(
      [profileRows[2]],
      [],
      [{ id: "p9", title: "Paga", mentorId: "m3" }],
    )
    expect(result).toHaveLength(1)
    expect(result[0].paid).toEqual([{ id: "p9", title: "Paga" }])
    expect(Object.keys(result[0]).sort()).toEqual(
      [
        "availableDays",
        "avatar_url",
        "bio",
        "id",
        "instagram_url",
        "linkedin_url",
        "name",
        "nextAvailableDate",
        "paid",
        "topics",
      ],
    )
  })
})
