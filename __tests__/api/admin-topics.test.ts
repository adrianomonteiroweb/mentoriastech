// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

const actor = vi.hoisted(() => ({ current: { id: "", role: "", full_name: "" } }))

vi.mock("@/lib/db", async () => ({
  ...(await import("@/lib/db/schema")),
  db: (await import("../helpers/fake-db")).fake.db,
}))
vi.mock("@/lib/utils/auth", () => {
  class AuthError extends Error {
    constructor(
      message: string,
      readonly status: number,
    ) {
      super(message)
    }
  }
  const requireRole = async (...roles: string[]) => {
    if (!roles.includes(actor.current.role)) throw new AuthError("Sem permissao", 403)
    return actor.current
  }
  return { AuthError, requireRole, requireMentorAccess: () => requireRole("admin", "mentor") }
})

import { GET, POST } from "@/app/api/admin/topics/route"
import { DELETE, PUT } from "@/app/api/admin/topics/[id]/route"
import { PUT as SELECT } from "@/app/api/admin/topics/[id]/selection/route"
import { mentorTopics, mentoringTopics, profiles } from "@/lib/db/schema"
import { fake } from "../helpers/fake-db"

const ADMIN = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const KARLA = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const MENTEE = "cccccccc-cccc-4ccc-8ccc-cccccccccccc"

const request = (body?: unknown) =>
  new Request("http://localhost/api/admin/topics", {
    method: "POST",
    body: body === undefined ? undefined : JSON.stringify(body),
  })
const params = (id: string) => ({ params: Promise.resolve({ id }) })
const select = (id: string, body: unknown) => SELECT(request(body), params(id))
const links = () => fake.rows(mentorTopics).map((row) => `${row.mentorId}:${row.topicId}`)
const as = (id: string, role: string) => {
  actor.current = { id, role, full_name: "Nome" }
}

beforeEach(() => {
  fake.reset()
  fake.seed(profiles, [
    { id: ADMIN, role: "admin", fullName: "Adriano" },
    { id: KARLA, role: "mentor", fullName: "Karla" },
    { id: MENTEE, role: "mentee", fullName: "Maria" },
  ])
  fake.seed(mentoringTopics, [
    { id: "sos", name: "SOS", isActive: true, sortOrder: 1 },
    { id: "web", name: "Web", isActive: true, sortOrder: 2 },
    { id: "rascunho", name: "Rascunho", isActive: false, sortOrder: 3 },
    { id: "antigo", name: "Antigo", isActive: false, sortOrder: 4, archivedAt: new Date() },
  ])
  fake.seed(mentorTopics, [
    { mentorId: KARLA, topicId: "sos" },
    { mentorId: ADMIN, topicId: "web" },
  ])
})

describe("catálogo de temas", () => {
  it("só o admin cria, edita e remove", async () => {
    as(KARLA, "mentor")
    const body = { name: "Meu tema", track: "carreira" }
    expect((await POST(request(body))).status).toBe(403)
    expect((await PUT(request({ name: "Outro" }), params("sos"))).status).toBe(403)
    expect((await DELETE(request(), params("sos"))).status).toBe(403)
    expect(fake.rows(mentoringTopics)).toHaveLength(4)
    expect(fake.rows(mentoringTopics)[0].name).toBe("SOS")
  })

  it("admin cria o tema sem mentor, no fim da lista", async () => {
    as(ADMIN, "admin")
    const res = await POST(request({ name: " Liderança ", track: "carreira", description: "" }))
    expect(res.status).toBe(201)
    expect((await res.json()).data).toMatchObject({
      name: "Liderança",
      track: "carreira",
      description: null,
      sort_order: 5,
      mentor_ids: [],
    })
    expect(links()).toHaveLength(2)
  })

  it("recusa nome repetido, mas libera o de um tema removido", async () => {
    as(ADMIN, "admin")
    expect((await POST(request({ name: "sos", track: "carreira" }))).status).toBe(409)
    expect((await PUT(request({ name: "SÓS" }), params("web"))).status).toBe(409)
    expect((await PUT(request({ name: "SOS" }), params("sos"))).status).toBe(200)
    expect((await POST(request({ name: "Antigo", track: "tecnico" }))).status).toBe(201)
  })

  it("recusa tema sem frente", async () => {
    as(ADMIN, "admin")
    expect((await POST(request({ name: "Liderança" }))).status).toBe(400)
  })

  it("remover tira o tema das telas e dos mentores, mas preserva o registro", async () => {
    as(ADMIN, "admin")
    expect((await DELETE(request(), params("sos"))).status).toBe(200)
    expect(links()).toEqual([`${ADMIN}:web`])
    expect(fake.rows(mentoringTopics).find((t) => t.id === "sos")).toMatchObject({
      name: "SOS",
      isActive: false,
      archivedAt: expect.any(Date),
    })
    const { data } = await (await GET()).json()
    expect(data.map((t: { id: string }) => t.id)).toEqual(["web", "rascunho"])
  })

  it("admin vê todos os mentores; o mentor vê só os temas ativos e a própria seleção", async () => {
    as(ADMIN, "admin")
    const admin = await (await GET()).json()
    expect(admin.can_manage).toBe(true)
    expect(admin.mentors.map((m: { id: string }) => m.id).sort()).toEqual([ADMIN, KARLA])
    expect(admin.data.map((t: { id: string }) => t.id)).toEqual(["sos", "web", "rascunho"])

    as(KARLA, "mentor")
    const mentor = await (await GET()).json()
    expect(mentor.can_manage).toBe(false)
    expect(mentor.mentors.map((m: { id: string }) => m.id)).toEqual([KARLA])
    expect(
      mentor.data.map((t: { id: string; mentor_ids: string[] }) => [t.id, t.mentor_ids]),
    ).toEqual([
      ["sos", [KARLA]],
      ["web", []],
    ])
  })
})

describe("seleção de temas", () => {
  it("o mentor marca e desmarca os próprios temas, sem afetar os outros", async () => {
    as(KARLA, "mentor")
    expect((await select("web", { selected: true })).status).toBe(200)
    expect(links()).toContain(`${KARLA}:web`)
    expect((await select("web", { selected: false })).status).toBe(200)
    expect(links()).toEqual([`${KARLA}:sos`, `${ADMIN}:web`])
  })

  it("o mentor não mexe na seleção de outro", async () => {
    as(KARLA, "mentor")
    expect((await select("web", { selected: false, mentor_id: ADMIN })).status).toBe(403)
    expect(links()).toContain(`${ADMIN}:web`)
  })

  it("o admin marca por qualquer mentor, mas não por um mentorado", async () => {
    as(ADMIN, "admin")
    expect((await select("web", { selected: true, mentor_id: KARLA })).status).toBe(200)
    expect(links()).toContain(`${KARLA}:web`)
    expect((await select("web", { selected: true, mentor_id: MENTEE })).status).toBe(404)
  })

  it("tema inativo ou removido não pode ser marcado pelo mentor", async () => {
    as(KARLA, "mentor")
    expect((await select("rascunho", { selected: true })).status).toBe(404)
    expect((await select("antigo", { selected: true })).status).toBe(404)
  })

  it("mentorado não acessa", async () => {
    as(MENTEE, "mentee")
    expect((await GET()).status).toBe(403)
    expect((await select("sos", { selected: true })).status).toBe(403)
  })
})
