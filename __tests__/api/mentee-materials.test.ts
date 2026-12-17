// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

const { session, mockList } = vi.hoisted(() => {
  return { session: { email: "" }, mockList: vi.fn() }
})

vi.mock("@/lib/db", async () => ({
  ...(await import("@/lib/db/schema")),
  db: (await import("../helpers/fake-db")).fake.db,
}))
vi.mock("@vercel/blob", () => ({ put: vi.fn(), get: vi.fn(), list: mockList, del: vi.fn() }))
vi.mock("@/lib/audit", () => ({ logAuditEvent: vi.fn() }))
vi.mock("@/lib/utils/pdf-to-markdown", () => ({ extractPdfText: async () => "" }))
vi.mock("@/lib/utils/mentee-access", () => ({
  requireMenteeAccess: async () => {
    if (!session.email) throw Object.assign(new Error("Nao autenticado"), { status: 401 })
    return session
  },
}))

import { GET } from "@/app/api/minhas-mentorias/resume/download/route"
import { opportunityResumes, profiles } from "@/lib/db/schema"
import { fake } from "../helpers/fake-db"

const PDF = "private/resumes/maria/da-mentoria.pdf"
const download = () =>
  GET(new Request("http://localhost/api/minhas-mentorias/resume/download?id=r1"))

describe("currículo da mentoria em Minhas Mentorias", () => {
  beforeEach(() => {
    mockList.mockResolvedValue({ blobs: [{ pathname: PDF, url: `https://blob.test/${PDF}` }] })
    vi.stubGlobal("fetch", vi.fn(async () => new Response("pdf")))
    fake.reset()
    fake.seed(profiles, [
      { id: "maria", email: "maria@test.com", role: "mentee" },
      { id: "joao", email: "joao@test.com", role: "mentee" },
    ])
    fake.seed(opportunityResumes, [{ id: "r1", profileId: "maria", fileUrl: PDF }])
  })

  it("a pessoa baixa o próprio arquivo", async () => {
    session.email = "maria@test.com"
    expect((await download()).status).toBe(200)
  })

  it("outra pessoa não encontra o arquivo", async () => {
    session.email = "joao@test.com"
    expect((await download()).status).toBe(404)
  })

  it("sem sessão não há acesso", async () => {
    session.email = ""
    expect((await download()).status).toBe(401)
  })
})
