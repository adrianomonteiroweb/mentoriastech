import { beforeEach, describe, expect, it, vi } from "vitest"

// Gestão de contas de mentores (/admin/mentors): só o admin cria, edita e
// desativa; desativar tira do ar temas, horários e mentorias pagas.

const h = vi.hoisted(() => {
  const selectQueue: unknown[][] = []
  const writes: { op: string; table: unknown; args: unknown[] }[] = []

  function selectChain() {
    const next = () => Promise.resolve(selectQueue.shift() ?? [])
    const b: Record<string, unknown> = {}
    for (const m of ["from", "innerJoin", "where", "groupBy"]) b[m] = () => b
    b.limit = () => next()
    b.then = (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => next().then(res, rej)
    return b
  }

  function writeChain(op: string, table: unknown) {
    const b: Record<string, unknown> = {}
    for (const m of ["set", "values", "where", "onConflictDoUpdate", "onConflictDoNothing"]) {
      b[m] = (...args: unknown[]) => {
        writes.push({ op: `${op}.${m}`, table, args })
        return b
      }
    }
    b.returning = () => Promise.resolve(selectQueue.shift() ?? [])
    b.then = (res: (v: unknown) => unknown, rej: (e: unknown) => unknown) => Promise.resolve([]).then(res, rej)
    return b
  }

  return { selectQueue, writes, selectChain, writeChain, requireRole: vi.fn() }
})

vi.mock("@/lib/db", () => {
  const table = (name: string) =>
    new Proxy({ __name: name }, { get: (t, p) => (p === "__name" ? t.__name : `${name}.${String(p)}`) })
  return {
    db: {
      select: vi.fn(() => h.selectChain()),
      update: vi.fn((t: unknown) => h.writeChain("update", t)),
      insert: vi.fn((t: unknown) => h.writeChain("insert", t)),
      delete: vi.fn((t: unknown) => h.writeChain("delete", t)),
    },
    bookings: table("bookings"),
    profiles: table("profiles"),
    userRoles: table("userRoles"),
    mentorTopics: table("mentorTopics"),
    mentoringTopics: table("mentoringTopics"),
    mentoringSlots: table("mentoringSlots"),
    paidMentorships: table("paidMentorships"),
  }
})

vi.mock("bcryptjs", () => ({ default: { hash: vi.fn(async (p: string) => `hash:${p}`) } }))

vi.mock("@/lib/utils/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/utils/auth")>()
  return { ...actual, requireRole: h.requireRole }
})

import { GET, POST } from "@/app/api/admin/mentors/route"
import { PATCH } from "@/app/api/admin/mentors/[id]/route"

const ADMIN = { id: "admin-1", role: "admin" }

function req(method: string, body?: unknown) {
  return new Request("http://localhost/api/admin/mentors", {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

const params = (id: string) => ({ params: Promise.resolve({ id }) })

function tablesWritten(op: string) {
  return h.writes
    .filter((w) => w.op.startsWith(op))
    .map((w) => (w.table as { __name: string }).__name)
}

function valuesWritten(op: string, tableName: string) {
  return h.writes
    .filter((w) => w.op.startsWith(op) && (w.table as { __name: string }).__name === tableName)
    .flatMap((w) => w.args)
}

beforeEach(() => {
  vi.clearAllMocks()
  h.selectQueue.length = 0
  h.writes.length = 0
  h.requireRole.mockResolvedValue(ADMIN)
})

describe("autorização", () => {
  it.each([
    ["GET", () => GET()],
    ["POST", () => POST(req("POST", { full_name: "Ana", email: "ana@test.com", password: "12345678" }))],
    ["PATCH", () => PATCH(req("PATCH", { active: false }), params("mentor-1"))],
  ])("%s exige admin (mentor recebe 403)", async (_name, call) => {
    h.requireRole.mockRejectedValue(Object.assign(new Error("Acesso nao autorizado"), { status: 403 }))
    const res = await call()
    expect(res.status).toBe(403)
    expect(h.requireRole).toHaveBeenCalledWith("admin")
    expect(h.writes).toHaveLength(0)
  })
})

describe("GET /api/admin/mentors", () => {
  it("lista admin e mentores com foto e contadores, sem senha", async () => {
    h.selectQueue.push(
      [
        { id: "admin-1", fullName: "Adm", email: "adm@test.com", role: "admin", avatarUrl: null, bio: null, linkedinUrl: null },
        { id: "mentor-1", fullName: null, email: "m@test.com", role: "mentor", avatarUrl: "https://x/a.png", bio: "Bio", linkedinUrl: null },
      ],
      [{ mentorId: "mentor-1", total: 2 }],
      [{ mentorId: "mentor-1", total: 5 }],
    )

    const res = await GET()
    const { data } = await res.json()

    expect(res.status).toBe(200)
    expect(data).toHaveLength(2)
    expect(data[1]).toMatchObject({
      id: "mentor-1",
      name: "m@test.com",
      avatar_url: "https://x/a.png",
      topics_count: 2,
      bookings_count: 5,
    })
    expect(JSON.stringify(data)).not.toMatch(/password/i)
  })
})

describe("POST /api/admin/mentors", () => {
  it("valida o payload", async () => {
    const res = await POST(req("POST", { full_name: "A", email: "x" }))
    expect(res.status).toBe(400)
  })

  it("cria conta nova de mentor com senha criptografada e role em user_roles", async () => {
    h.selectQueue.push([]) // email livre
    h.selectQueue.push([{ id: "new-1" }]) // returning do insert

    const res = await POST(req("POST", { full_name: "Ana Souza", email: "Ana@Test.com", password: "senha-forte" }))

    expect(res.status).toBe(201)
    expect(await res.json()).toEqual({ data: { id: "new-1", created: true } })
    expect(valuesWritten("insert.values", "profiles")).toContainEqual(
      expect.objectContaining({ email: "ana@test.com", role: "mentor", passwordHash: "hash:senha-forte" }),
    )
    expect(valuesWritten("insert.values", "userRoles")).toContainEqual(
      expect.objectContaining({ userId: "new-1", role: "mentor", assignedBy: "admin-1" }),
    )
  })

  it("exige senha para conta nova", async () => {
    h.selectQueue.push([])
    const res = await POST(req("POST", { full_name: "Ana Souza", email: "ana@test.com" }))
    expect(res.status).toBe(400)
  })

  it("promove mentorado existente a mentor", async () => {
    h.selectQueue.push([{ id: "mentee-1", role: "mentee", passwordHash: "old" }])

    const res = await POST(req("POST", { full_name: "Ana Souza", email: "ana@test.com" }))

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ data: { id: "mentee-1", created: false } })
    expect(valuesWritten("update.set", "profiles")).toContainEqual(expect.objectContaining({ role: "mentor" }))
    expect(valuesWritten("insert.values", "userRoles")).toContainEqual(
      expect.objectContaining({ userId: "mentee-1", role: "mentor" }),
    )
  })

  it("não altera email que já é mentor, admin ou RH", async () => {
    for (const role of ["mentor", "admin", "hr"]) {
      h.selectQueue.push([{ id: "x", role, passwordHash: "h" }])
      const res = await POST(req("POST", { full_name: "Ana Souza", email: "ana@test.com", password: "12345678" }))
      expect(res.status).toBe(409)
    }
    expect(h.writes).toHaveLength(0)
  })
})

describe("PATCH /api/admin/mentors/[id]", () => {
  it("admin não altera a própria conta por aqui", async () => {
    const res = await PATCH(req("PATCH", { active: false }), params("admin-1"))
    expect(res.status).toBe(400)
    expect(h.writes).toHaveLength(0)
  })

  it("404 para perfil que não é mentor", async () => {
    h.selectQueue.push([{ id: "hr-1", role: "hr" }])
    const res = await PATCH(req("PATCH", { full_name: "Novo" }), params("hr-1"))
    expect(res.status).toBe(404)
    expect(h.writes).toHaveLength(0)
  })

  it("não rebaixa outro admin", async () => {
    h.selectQueue.push([{ id: "admin-2", role: "admin" }])
    const res = await PATCH(req("PATCH", { active: false }), params("admin-2"))
    expect(res.status).toBe(404)
    expect(h.writes).toHaveLength(0)
  })

  it("atualiza dados e redefine senha", async () => {
    h.selectQueue.push([{ id: "mentor-1", role: "mentor" }])
    const res = await PATCH(req("PATCH", { full_name: "Novo Nome", password: "nova-senha-1" }), params("mentor-1"))

    expect(res.status).toBe(200)
    expect(valuesWritten("update.set", "profiles")).toContainEqual(
      expect.objectContaining({ fullName: "Novo Nome", passwordHash: "hash:nova-senha-1" }),
    )
  })

  it("desativar rebaixa para mentorado e tira do ar temas, horários e mentorias pagas", async () => {
    h.selectQueue.push([{ id: "mentor-1", role: "mentor" }])
    const res = await PATCH(req("PATCH", { active: false }), params("mentor-1"))

    expect(res.status).toBe(200)
    expect(valuesWritten("update.set", "profiles")).toContainEqual(expect.objectContaining({ role: "mentee" }))
    expect(valuesWritten("insert.values", "userRoles")).toContainEqual(
      expect.objectContaining({ userId: "mentor-1", role: "mentee" }),
    )
    expect(tablesWritten("update.set")).toEqual(
      expect.arrayContaining(["mentoringSlots", "paidMentorships"]),
    )
    // Sai só a seleção dele; o tema continua no catálogo para os outros mentores.
    expect(tablesWritten("delete")).toContain("mentorTopics")
    expect(tablesWritten("update.set")).not.toContain("mentoringTopics")
    for (const table of ["mentoringSlots", "paidMentorships"]) {
      expect(valuesWritten("update.set", table)).toContainEqual(expect.objectContaining({ isActive: false }))
    }
  })

  it("reativa um mentor desativado", async () => {
    h.selectQueue.push([{ id: "mentor-1", role: "mentee" }])
    const res = await PATCH(req("PATCH", { active: true }), params("mentor-1"))

    expect(res.status).toBe(200)
    expect(valuesWritten("update.set", "profiles")).toContainEqual(expect.objectContaining({ role: "mentor" }))
  })

  it("rejeita payload vazio ou senha curta", async () => {
    expect((await PATCH(req("PATCH", {}), params("mentor-1"))).status).toBe(400)
    expect((await PATCH(req("PATCH", { password: "123" }), params("mentor-1"))).status).toBe(400)
  })
})
