import { beforeEach, describe, expect, it, vi } from "vitest"

// Isolamento de dados entre mentores na área /admin.
// Cenário: mentor A e mentor B. Mentor B nunca pode ler, alterar ou excluir
// agendamentos, tarefas, anexos, mentorados ou oportunidades do mentor A.
// O admin enxerga tudo.

const MENTOR_A = { id: "mentor-a", role: "mentor" as const }
const MENTOR_B = { id: "mentor-b", role: "mentor" as const }
const ADMIN = { id: "admin-1", role: "admin" as const }

const h = vi.hoisted(() => {
  // Fila de resultados das consultas de leitura (select), na ordem em que o
  // código as executa. Escritas (update/insert/delete) são registradas.
  const selectQueue: unknown[][] = []
  const writes: { op: string; args: unknown[] }[] = []

  function selectChain() {
    const next = () => Promise.resolve(selectQueue.shift() ?? [])
    const builder: Record<string, unknown> = {}
    for (const m of ["from", "where", "leftJoin", "innerJoin", "orderBy", "groupBy"]) {
      builder[m] = () => builder
    }
    builder.limit = () => next()
    builder.then = (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => next().then(res, rej)
    return builder
  }

  function writeChain(op: string) {
    const builder: Record<string, unknown> = {}
    for (const m of ["set", "values", "where", "onConflictDoUpdate", "onConflictDoNothing"]) {
      builder[m] = (...args: unknown[]) => {
        writes.push({ op: `${op}.${m}`, args })
        return builder
      }
    }
    builder.returning = () => Promise.resolve(selectQueue.shift() ?? [])
    builder.then = (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) =>
      Promise.resolve([]).then(res, rej)
    return builder
  }

  return {
    selectQueue,
    writes,
    selectChain,
    writeChain,
    requireMentorAccess: vi.fn(),
    requireRole: vi.fn(),
    hasBookingConflict: vi.fn(),
    getTasksByBookingId: vi.fn(),
    getTaskById: vi.fn(),
    updateTask: vi.fn(),
    deleteTask: vi.fn(),
    getAttachmentsByBookingId: vi.fn(),
    getEventsByOpportunityId: vi.fn(),
    eqCalls: [] as unknown[][],
  }
})

vi.mock("drizzle-orm", async (importOriginal) => {
  const actual = await importOriginal<typeof import("drizzle-orm")>()
  return {
    ...actual,
    eq: (a: unknown, b: unknown) => {
      h.eqCalls.push([a, b])
      return { eq: [a, b] }
    },
    and: (...conds: unknown[]) => ({ and: conds }),
  }
})

vi.mock("@/lib/db", () => {
  const table = (name: string) => new Proxy({}, { get: (_t, p) => `${name}.${String(p)}` })
  return {
    db: {
      select: vi.fn(() => h.selectChain()),
      update: vi.fn(() => h.writeChain("update")),
      insert: vi.fn(() => h.writeChain("insert")),
      delete: vi.fn(() => h.writeChain("delete")),
    },
    bookings: table("bookings"),
    profiles: table("profiles"),
    mentorTopics: table("mentorTopics"),
    mentoringTopics: table("mentoringTopics"),
    mentoringSlots: table("mentoringSlots"),
    opportunities: table("opportunities"),
    opportunityEvents: table("opportunityEvents"),
    companies: table("companies"),
  }
})

vi.mock("@/lib/utils/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/utils/auth")>()
  return {
    ...actual,
    requireMentorAccess: h.requireMentorAccess,
    requireRole: h.requireRole,
    getMentorId: (profile: { id: string }) => profile.id,
  }
})

vi.mock("@/lib/db/booking-conflicts", () => ({
  hasBookingConflict: h.hasBookingConflict,
  normalizeBookingTime: (t: string) => (t && t.length === 5 ? `${t}:00` : t),
}))
vi.mock("@/lib/db/booking-select", () => ({
  bookingSelect: {},
  isOptionalBookingMetadataPersistenceError: () => false,
}))
vi.mock("@/lib/db/mappers", () => ({
  toBooking: (x: unknown) => x,
  toProfile: (x: { id: string }) => ({ ...x, resume_url: null }),
  toMentoringSlot: (x: unknown) => x,
}))
vi.mock("@/lib/booking-notifications", () => ({ sendBookingStatusEmail: vi.fn() }))
vi.mock("@/lib/google-calendar", () => ({
  createCalendarEvent: vi.fn(),
  deleteCalendarEvent: vi.fn(),
}))
vi.mock("@/lib/db/booking-tasks", () => ({
  getTasksByBookingId: h.getTasksByBookingId,
  getTaskById: h.getTaskById,
  updateTask: h.updateTask,
  deleteTask: h.deleteTask,
  createTask: vi.fn(),
}))
vi.mock("@/lib/db/booking-attachments", () => ({
  getAttachmentsByBookingId: h.getAttachmentsByBookingId,
  createAttachment: vi.fn(),
}))
vi.mock("@/lib/db/mentee-opportunities", () => ({
  getEventsByOpportunityId: h.getEventsByOpportunityId,
}))
vi.mock("@/app/api/minhas-mentorias/opportunities/route", () => ({
  mapOpportunity: (row: { opportunity: { id: string } }) => ({ id: row.opportunity.id }),
}))
vi.mock("@/lib/utils/resume-access", () => ({
  safeProfileResumeHref: () => null,
}))

import { PUT as bookingPUT, DELETE as bookingDELETE } from "@/app/api/admin/bookings/[id]/route"
import { GET as tasksGET } from "@/app/api/admin/bookings/[id]/tasks/route"
import { PUT as taskPUT, DELETE as taskDELETE } from "@/app/api/admin/bookings/[id]/tasks/[taskId]/route"
import { GET as attachmentsGET } from "@/app/api/admin/bookings/[id]/attachments/route"
import { PUT as menteePUT, DELETE as menteeDELETE } from "@/app/api/admin/mentees/[id]/route"
import { GET as opportunitiesGET } from "@/app/api/admin/mentee-opportunities/route"
import { GET as opportunityGET } from "@/app/api/admin/mentee-opportunities/[id]/route"
import { POST as commentPOST } from "@/app/api/admin/mentee-opportunities/[id]/comments/route"
import { GET as slotsGET } from "@/app/api/admin/slots/route"

const bookingOfA = {
  booking: {
    id: "booking-a",
    mentorId: MENTOR_A.id,
    menteeId: "mentee-a",
    topicId: "topic-a",
    status: "pending",
    sessionDate: "2026-12-20",
    startTime: "14:00:00",
    bookingType: "free",
    googleEventId: null,
  },
  topic: { name: "Carreira" },
  profile: { fullName: "Maria", email: "maria@test.com" },
}

function json(method: string, url: string, body?: unknown) {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

const params = <T extends Record<string, string>>(p: T) => ({ params: Promise.resolve(p) })

function writesOf(op: string) {
  return h.writes.filter((w) => w.op.startsWith(op))
}

beforeEach(() => {
  vi.clearAllMocks()
  h.selectQueue.length = 0
  h.writes.length = 0
  h.eqCalls.length = 0
  h.hasBookingConflict.mockResolvedValue(false)
  h.getTasksByBookingId.mockResolvedValue([{ id: "task-1" }])
  h.getAttachmentsByBookingId.mockResolvedValue([])
  h.getEventsByOpportunityId.mockResolvedValue([])
})

describe("PUT /api/admin/bookings/[id]", () => {
  it("mentor B recebe 404 ao alterar agendamento do mentor A e nada é gravado", async () => {
    h.requireMentorAccess.mockResolvedValue(MENTOR_B)
    h.selectQueue.push([bookingOfA])

    const res = await bookingPUT(
      json("PUT", "http://localhost/api/admin/bookings/booking-a", { notes: "x" }),
      params({ id: "booking-a" }),
    )

    expect(res.status).toBe(404)
    expect(writesOf("update")).toHaveLength(0)
  })

  it("mentor A altera o próprio agendamento e o conflito é checado só na agenda dele", async () => {
    h.requireMentorAccess.mockResolvedValue(MENTOR_A)
    h.selectQueue.push([bookingOfA])
    h.selectQueue.push([{ ...bookingOfA.booking }]) // returning do update

    const res = await bookingPUT(
      json("PUT", "http://localhost/api/admin/bookings/booking-a", { start_time: "21:00" }),
      params({ id: "booking-a" }),
    )

    expect(res.status).toBe(200)
    expect(h.hasBookingConflict).toHaveBeenCalledWith(
      expect.objectContaining({ mentorId: MENTOR_A.id, excludeBookingId: "booking-a" }),
    )
  })

  it("rejeita tema de outro mentor", async () => {
    h.requireMentorAccess.mockResolvedValue(MENTOR_A)
    h.selectQueue.push([bookingOfA])
    h.selectQueue.push([]) // isTopicOfferedBy: tema não é do mentor A

    const res = await bookingPUT(
      json("PUT", "http://localhost/api/admin/bookings/booking-a", {
        topic_id: "11111111-1111-4111-8111-111111111111",
      }),
      params({ id: "booking-a" }),
    )

    expect(res.status).toBe(400)
    expect(writesOf("update")).toHaveLength(0)
  })

  it("admin altera agendamento de qualquer mentor", async () => {
    h.requireMentorAccess.mockResolvedValue(ADMIN)
    h.selectQueue.push([bookingOfA])
    h.selectQueue.push([{ ...bookingOfA.booking }])

    const res = await bookingPUT(
      json("PUT", "http://localhost/api/admin/bookings/booking-a", { notes: "x" }),
      params({ id: "booking-a" }),
    )

    expect(res.status).toBe(200)
  })
})

describe("DELETE /api/admin/bookings/[id]", () => {
  it("mentor B não exclui agendamento do mentor A", async () => {
    h.requireMentorAccess.mockResolvedValue(MENTOR_B)
    h.selectQueue.push([bookingOfA])

    const res = await bookingDELETE(
      json("DELETE", "http://localhost/api/admin/bookings/booking-a"),
      params({ id: "booking-a" }),
    )

    expect(res.status).toBe(404)
    expect(writesOf("delete")).toHaveLength(0)
  })

  it("mentor A exclui o próprio agendamento", async () => {
    h.requireMentorAccess.mockResolvedValue(MENTOR_A)
    h.selectQueue.push([bookingOfA])

    const res = await bookingDELETE(
      json("DELETE", "http://localhost/api/admin/bookings/booking-a"),
      params({ id: "booking-a" }),
    )

    expect(res.status).toBe(200)
    expect(writesOf("delete").length).toBeGreaterThan(0)
  })
})

describe("tarefas e anexos de agendamento", () => {
  it("mentor B não lista tarefas do agendamento do mentor A", async () => {
    h.requireMentorAccess.mockResolvedValue(MENTOR_B)
    h.selectQueue.push([{ mentorId: MENTOR_A.id, menteeId: "mentee-a" }])

    const res = await tasksGET(json("GET", "http://localhost/x"), params({ id: "booking-a" }))

    expect(res.status).toBe(404)
    expect(h.getTasksByBookingId).not.toHaveBeenCalled()
  })

  it("mentor A lista as próprias tarefas", async () => {
    h.requireMentorAccess.mockResolvedValue(MENTOR_A)
    h.selectQueue.push([{ mentorId: MENTOR_A.id, menteeId: "mentee-a" }])

    const res = await tasksGET(json("GET", "http://localhost/x"), params({ id: "booking-a" }))

    expect(res.status).toBe(200)
    expect(h.getTasksByBookingId).toHaveBeenCalledWith("booking-a")
  })

  it("agendamento inexistente responde 404", async () => {
    h.requireMentorAccess.mockResolvedValue(ADMIN)
    h.selectQueue.push([])

    const res = await tasksGET(json("GET", "http://localhost/x"), params({ id: "nope" }))
    expect(res.status).toBe(404)
  })

  it("mentor B não edita nem exclui tarefa do mentor A", async () => {
    h.requireMentorAccess.mockResolvedValue(MENTOR_B)
    h.selectQueue.push([{ mentorId: MENTOR_A.id, menteeId: "mentee-a" }])
    const put = await taskPUT(
      json("PUT", "http://localhost/x", { completed: true }),
      params({ id: "booking-a", taskId: "task-1" }),
    )

    h.selectQueue.push([{ mentorId: MENTOR_A.id, menteeId: "mentee-a" }])
    const del = await taskDELETE(json("DELETE", "http://localhost/x"), params({ id: "booking-a", taskId: "task-1" }))

    expect(put.status).toBe(404)
    expect(del.status).toBe(404)
    expect(h.updateTask).not.toHaveBeenCalled()
    expect(h.deleteTask).not.toHaveBeenCalled()
  })

  it("tarefa de outro agendamento não pode ser alterada pela URL de um agendamento próprio", async () => {
    h.requireMentorAccess.mockResolvedValue(MENTOR_B)
    h.selectQueue.push([{ mentorId: MENTOR_B.id, menteeId: "mentee-b" }])
    h.getTaskById.mockResolvedValue({ id: "task-a", bookingId: "booking-a" })

    const res = await taskPUT(
      json("PUT", "http://localhost/x", { completed: true }),
      params({ id: "booking-b", taskId: "task-a" }),
    )

    expect(res.status).toBe(404)
    expect(h.updateTask).not.toHaveBeenCalled()
  })

  it("mentor B não vê anexos do agendamento do mentor A", async () => {
    h.requireMentorAccess.mockResolvedValue(MENTOR_B)
    h.selectQueue.push([{ mentorId: MENTOR_A.id, menteeId: "mentee-a" }])

    const res = await attachmentsGET(json("GET", "http://localhost/x"), params({ id: "booking-a" }))

    expect(res.status).toBe(404)
    expect(h.getAttachmentsByBookingId).not.toHaveBeenCalled()
  })
})

describe("mentorados", () => {
  it("mentor sem vínculo não edita o mentorado", async () => {
    h.requireMentorAccess.mockResolvedValue(MENTOR_B)
    h.selectQueue.push([]) // nenhum agendamento entre mentor B e o mentorado

    const res = await menteePUT(
      json("PUT", "http://localhost/x", { full_name: "Novo nome" }),
      params({ id: "mentee-a" }),
    )

    expect(res.status).toBe(404)
    expect(writesOf("update")).toHaveLength(0)
  })

  it("mentor com agendamento edita o mentorado", async () => {
    h.requireMentorAccess.mockResolvedValue(MENTOR_A)
    h.selectQueue.push([{ id: "booking-a" }]) // vínculo
    h.selectQueue.push([{ id: "mentee-a", role: "mentee" }]) // perfil
    h.selectQueue.push([{ id: "mentee-a", role: "mentee", fullName: "Novo nome" }]) // returning

    const res = await menteePUT(
      json("PUT", "http://localhost/x", { full_name: "Novo nome" }),
      params({ id: "mentee-a" }),
    )

    expect(res.status).toBe(200)
  })

  it("apenas o admin exclui a conta de um mentorado", async () => {
    h.requireRole.mockRejectedValue(Object.assign(new Error("Acesso nao autorizado"), { status: 403 }))

    const res = await menteeDELETE(json("DELETE", "http://localhost/x"), params({ id: "mentee-a" }))

    expect(res.status).toBe(403)
    expect(h.requireRole).toHaveBeenCalledWith("admin")
    expect(writesOf("delete")).toHaveLength(0)
  })
})

describe("oportunidades dos mentorados", () => {
  it("mentor sem vínculo não lista oportunidades do mentorado", async () => {
    h.requireRole.mockResolvedValue(MENTOR_B)
    h.selectQueue.push([]) // sem vínculo

    const res = await opportunitiesGET(json("GET", "http://localhost/api/admin/mentee-opportunities?mentee_id=mentee-a"))
    expect(res.status).toBe(404)
  })

  it("mentor com vínculo lista as oportunidades", async () => {
    h.requireRole.mockResolvedValue(MENTOR_A)
    h.selectQueue.push([{ id: "booking-a" }])
    h.selectQueue.push([{ opportunity: { id: "opp-1" } }])

    const res = await opportunitiesGET(json("GET", "http://localhost/api/admin/mentee-opportunities?mentee_id=mentee-a"))
    expect(res.status).toBe(200)
    expect((await res.json()).data).toEqual([{ id: "opp-1" }])
  })

  it("mentor sem vínculo não abre nem comenta oportunidade", async () => {
    h.requireRole.mockResolvedValue(MENTOR_B)
    h.selectQueue.push([{ profileId: "mentee-a" }], [])
    const get = await opportunityGET(json("GET", "http://localhost/x"), params({ id: "opp-1" }))

    h.selectQueue.push([{ profileId: "mentee-a" }], [])
    const post = await commentPOST(json("POST", "http://localhost/x", { body: "oi" }), params({ id: "opp-1" }))

    expect(get.status).toBe(404)
    expect(post.status).toBe(404)
    expect(writesOf("insert")).toHaveLength(0)
  })
})

describe("listagens escopadas", () => {
  it("mentor ignora ?mentorId= de outro mentor ao listar horários", async () => {
    h.requireMentorAccess.mockResolvedValue(MENTOR_B)
    h.selectQueue.push([])

    const res = await slotsGET(json("GET", `http://localhost/api/admin/slots?mentorId=${MENTOR_A.id}`))

    expect(res.status).toBe(200)
    expect(h.eqCalls).toContainEqual(["mentoringSlots.mentorId", MENTOR_B.id])
    expect(h.eqCalls).not.toContainEqual(["mentoringSlots.mentorId", MENTOR_A.id])
  })

  it("admin pode filtrar horários de um mentor", async () => {
    h.requireMentorAccess.mockResolvedValue(ADMIN)
    h.selectQueue.push([])

    await slotsGET(json("GET", `http://localhost/api/admin/slots?mentorId=${MENTOR_A.id}`))

    expect(h.eqCalls).toContainEqual(["mentoringSlots.mentorId", MENTOR_A.id])
  })
})
