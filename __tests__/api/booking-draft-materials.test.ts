// @vitest-environment node
import { SignJWT } from "jose"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { mockPut, mockSession } = vi.hoisted(() => ({ mockPut: vi.fn(), mockSession: vi.fn() }))

vi.mock("@/lib/db", async () => ({
  ...(await import("@/lib/db/schema")),
  db: (await import("../helpers/fake-db")).fake.db,
}))
vi.mock("@vercel/blob", () => ({ put: mockPut, get: vi.fn(), list: vi.fn(), del: vi.fn() }))
vi.mock("@/lib/audit", () => ({ logAuditEvent: vi.fn() }))
vi.mock("@/lib/utils/mentee-access", () => ({ getMenteeAccessSession: mockSession }))
vi.mock("@/lib/utils/pdf-to-markdown", () => ({ extractPdfText: async () => "texto" }))

import { POST } from "@/app/api/booking/draft/materials/route"
import { signBookingDraftToken } from "@/lib/auth/booking-draft-token"
import { bookingDrafts, opportunityResumes, profiles } from "@/lib/db/schema"
import { fake, pdfFile } from "../helpers/fake-db"

const DRAFT = "11111111-1111-4111-8111-111111111111"
const LINKEDIN = "https://www.linkedin.com/in/maria"
const GITHUB = "https://github.com/maria"

function send(token: string | null, fields: Record<string, string | File>) {
  const body = new FormData()
  for (const [name, value] of Object.entries(fields)) body.append(name, value)
  return POST(
    new Request("http://localhost/api/booking/draft/materials", {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body,
    }),
  )
}

const draft = () => fake.rows(bookingDrafts)[0]
const profile = () => fake.rows(profiles)[0]

describe("POST /api/booking/draft/materials", () => {
  let token: string

  beforeEach(async () => {
    vi.clearAllMocks()
    process.env.AUTH_SECRET = "test-secret-with-enough-length-32"
    mockSession.mockResolvedValue(null)
    mockPut.mockImplementation(async (pathname: string) => ({
      url: `https://blob.test/${pathname}`,
      pathname,
    }))
    fake.reset()
    fake.seed(profiles, [{ id: "maria", role: "mentee", linkedinUrl: null, githubUrl: "" }])
    fake.seed(bookingDrafts, [{ id: DRAFT, profileId: "maria", email: "maria@test.com", answers: { topic: "Carreira" } }])
    token = await signBookingDraftToken(DRAFT)
  })

  it("salva currículo e links no rascunho e completa o perfil vazio", async () => {
    const res = await send(token, { resume: pdfFile(), linkedin: LINKEDIN, github: GITHUB })

    expect(res.status).toBe(200)
    const [resume] = fake.rows(opportunityResumes)
    expect(await res.json()).toMatchObject({
      missing: [],
      materials: { resumeId: resume.id, resumeName: "curriculo", linkedin: LINKEDIN },
      savedResumes: [],
    })
    expect(resume.fileUrl).toMatch(/^private\/resumes\/maria\//)
    expect(draft()).toMatchObject({ resumeId: resume.id, linkedinUrl: LINKEDIN, githubUrl: GITHUB })
    expect(profile()).toMatchObject({
      linkedinUrl: LINKEDIN,
      githubUrl: GITHUB,
      resumeUrl: resume.fileUrl,
    })
  })

  it("aceita envio parcial e diz o que falta", async () => {
    const res = await send(token, { linkedin: LINKEDIN })
    expect(res.status).toBe(200)
    expect((await res.json()).missing).toEqual(["currículo"])
  })

  it("não sobrescreve links nem currículo padrão do perfil", async () => {
    Object.assign(profile(), {
      linkedinUrl: "https://www.linkedin.com/in/maria-antiga",
      resumeUrl: "private/resumes/maria/atual.pdf",
    })

    await send(token, { resume: pdfFile(), linkedin: LINKEDIN })

    expect(draft().linkedinUrl).toBe(LINKEDIN)
    expect(profile()).toMatchObject({
      linkedinUrl: "https://www.linkedin.com/in/maria-antiga",
      resumeUrl: "private/resumes/maria/atual.pdf",
    })
  })

  it("currículo já salvo só pode ser usado por quem está logado, e só o próprio", async () => {
    fake.seed(opportunityResumes, [
      { id: "cv-maria", profileId: "maria", label: "CV Maria" },
      { id: "cv-joao", profileId: "joao", label: "CV João" },
    ])
    expect((await send(token, { resumeId: "cv-maria" })).status).toBe(404)

    mockSession.mockResolvedValue({ email: "maria@test.com" })
    expect((await send(token, { resumeId: "cv-joao" })).status).toBe(404)
    expect(draft().resumeId).toBeUndefined()

    expect((await send(token, { resumeId: "cv-maria" })).status).toBe(200)
    expect(draft().resumeId).toBe("cv-maria")
  })

  it("visitante não vê currículos nem links do perfil do e-mail", async () => {
    profile().linkedinUrl = "https://www.linkedin.com/in/maria-antiga"
    fake.seed(opportunityResumes, [{ id: "cv-maria", profileId: "maria", label: "CV Maria" }])

    const body = await (await send(token, { github: GITHUB })).json()

    expect(body.savedResumes).toEqual([])
    expect(body.materials).toMatchObject({ resumeId: null, linkedin: "" })
  })

  it("recusa token ausente, adulterado ou expirado", async () => {
    const expired = await new SignJWT({ draftId: DRAFT })
      .setAudience("booking-draft")
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .setProtectedHeader({ alg: "HS256" })
      .sign(new TextEncoder().encode(process.env.AUTH_SECRET))

    for (const invalid of [null, `${token}x`, expired]) {
      expect((await send(invalid, { linkedin: LINKEDIN })).status).toBe(401)
    }
    expect(draft().linkedinUrl).toBeUndefined()
  })

  it.each([
    ["LinkedIn de outro site", { linkedin: "https://exemplo.com/maria" }, 400],
    ["GitHub de outro site", { github: "https://gitlab.com/maria" }, 400],
    ["link com javascript:", { portfolio: "javascript:alert(1)" }, 400],
    [
      "arquivo que só finge ser PDF",
      { resume: new File(["<html></html>"], "cv.pdf", { type: "application/pdf" }) },
      415,
    ],
    ["currículo acima de 4 MB", { resume: pdfFile("cv.pdf", 4 * 1024 * 1024 + 1) }, 413],
  ])("recusa %s", async (_case, fields, status) => {
    const res = await send(token, fields as Record<string, string | File>)
    expect(res.status).toBe(status)
    expect((await res.json()).error).toBeTruthy()
    expect(mockPut).not.toHaveBeenCalled()
    expect(fake.rows(opportunityResumes)).toHaveLength(0)
  })
})
