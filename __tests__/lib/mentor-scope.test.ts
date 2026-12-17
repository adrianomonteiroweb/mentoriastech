import { beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({ queue: [] as unknown[][] }))

vi.mock("@/lib/db", () => {
  const table = (name: string) => new Proxy({}, { get: (_t, p) => `${name}.${String(p)}` })
  const chain = () => {
    const b: Record<string, unknown> = {}
    for (const m of ["from", "where"]) b[m] = () => b
    b.limit = () => Promise.resolve(h.queue.shift() ?? [])
    return b
  }
  return {
    db: { select: vi.fn(chain) },
    bookings: table("bookings"),
    mentoringSlots: table("mentoringSlots"),
    mentorTopics: table("mentorTopics"),
    opportunities: table("opportunities"),
  }
})

import {
  assertBookingAccess,
  assertMenteeAccess,
  assertOpportunityAccess,
  canAccessBooking,
  isSlotOwnedBy,
  isTopicOfferedBy,
  resolveScopedMentorId,
} from "@/lib/utils/mentor-scope"

const ADMIN = { id: "admin-1", role: "admin" as const }
const MENTOR_A = { id: "mentor-a", role: "mentor" as const }
const MENTOR_B = { id: "mentor-b", role: "mentor" as const }

beforeEach(() => {
  h.queue.length = 0
})

describe("canAccessBooking", () => {
  it("admin acessa qualquer agendamento, inclusive sem mentor", () => {
    expect(canAccessBooking(ADMIN, "mentor-a")).toBe(true)
    expect(canAccessBooking(ADMIN, null)).toBe(true)
  })

  it("mentor só acessa os próprios", () => {
    expect(canAccessBooking(MENTOR_A, "mentor-a")).toBe(true)
    expect(canAccessBooking(MENTOR_B, "mentor-a")).toBe(false)
    expect(canAccessBooking(MENTOR_A, null)).toBe(false)
  })
})

describe("resolveScopedMentorId", () => {
  it("admin escolhe o mentor ou usa o próprio id", () => {
    expect(resolveScopedMentorId(ADMIN, "mentor-a")).toBe("mentor-a")
    expect(resolveScopedMentorId(ADMIN, null)).toBe("admin-1")
  })

  it("mentor sempre usa o próprio id", () => {
    expect(resolveScopedMentorId(MENTOR_B, "mentor-a")).toBe("mentor-b")
  })
})

describe("assertBookingAccess", () => {
  it("retorna o agendamento do próprio mentor", async () => {
    h.queue.push([{ mentorId: "mentor-a", menteeId: "mentee-1" }])
    await expect(assertBookingAccess(MENTOR_A, "b1")).resolves.toEqual({ mentorId: "mentor-a", menteeId: "mentee-1" })
  })

  it("responde 404 para agendamento de outro mentor", async () => {
    h.queue.push([{ mentorId: "mentor-a", menteeId: "mentee-1" }])
    await expect(assertBookingAccess(MENTOR_B, "b1")).rejects.toMatchObject({ status: 404 })
  })

  it("responde 404 para agendamento inexistente", async () => {
    h.queue.push([])
    await expect(assertBookingAccess(ADMIN, "b1")).rejects.toMatchObject({ status: 404 })
  })
})

describe("assertMenteeAccess", () => {
  it("admin não precisa de vínculo", async () => {
    await expect(assertMenteeAccess(ADMIN, "mentee-1")).resolves.toBeUndefined()
  })

  it("mentor com agendamento acessa", async () => {
    h.queue.push([{ id: "b1" }])
    await expect(assertMenteeAccess(MENTOR_A, "mentee-1")).resolves.toBeUndefined()
  })

  it("mentor sem agendamento recebe 404", async () => {
    h.queue.push([])
    await expect(assertMenteeAccess(MENTOR_B, "mentee-1")).rejects.toMatchObject({ status: 404 })
  })
})

describe("assertOpportunityAccess", () => {
  it("404 quando a oportunidade não existe", async () => {
    h.queue.push([])
    await expect(assertOpportunityAccess(MENTOR_A, "o1")).rejects.toMatchObject({ status: 404 })
  })

  it("404 quando o mentor não tem vínculo com o dono", async () => {
    h.queue.push([{ profileId: "mentee-1" }], [])
    await expect(assertOpportunityAccess(MENTOR_B, "o1")).rejects.toMatchObject({ status: 404 })
  })

  it("libera quando há vínculo", async () => {
    h.queue.push([{ profileId: "mentee-1" }], [{ id: "b1" }])
    await expect(assertOpportunityAccess(MENTOR_A, "o1")).resolves.toEqual({ profileId: "mentee-1" })
  })
})

describe("tema atendido e horário próprio", () => {
  it("isTopicOfferedBy / isSlotOwnedBy", async () => {
    h.queue.push([{ id: "t1" }], [], [{ id: "s1" }], [])
    expect(await isTopicOfferedBy("t1", "mentor-a")).toBe(true)
    expect(await isTopicOfferedBy("t1", "mentor-b")).toBe(false)
    expect(await isSlotOwnedBy("s1", "mentor-a")).toBe(true)
    expect(await isSlotOwnedBy("s1", "mentor-b")).toBe(false)
  })
})
