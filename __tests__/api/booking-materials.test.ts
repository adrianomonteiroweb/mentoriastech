// @vitest-environment node
import { SignJWT } from "jose"
import { beforeEach, describe, expect, it, vi } from "vitest"

const { mockPut, mockAudit } = vi.hoisted(() => {
  return { mockPut: vi.fn(), mockAudit: vi.fn() }
})

vi.mock("@/lib/db", async () => ({
  ...(await import("@/lib/db/schema")),
  db: (await import("../helpers/fake-db")).fake.db,
}))
vi.mock("@vercel/blob", () => ({ put: mockPut, get: vi.fn(), list: vi.fn(), del: vi.fn() }))
vi.mock("@/lib/audit", () => ({ logAuditEvent: mockAudit }))
vi.mock("@/lib/utils/pdf-to-markdown", () => ({ extractPdfText: async () => "texto" }))

import { POST } from "@/app/api/booking/materials/route"
import { signBookingMaterialsToken } from "@/lib/auth/booking-materials-token"
import { bookings, opportunityResumes, profiles } from "@/lib/db/schema"
import { fake, pdfFile } from "../helpers/fake-db"

const LINKEDIN = "https://www.linkedin.com/in/maria"
const GITHUB = "https://github.com/maria"

function send(token: string | null, fields: Record<string, string | File>) {
  const body = new FormData()
  for (const [name, value] of Object.entries(fields)) body.append(name, value)
  return POST(
    new Request("http://localhost/api/booking/materials", {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body,
    }),
  )
}

const booking = () => fake.rows(bookings).find((row) => row.id === "booking-1")!
const profile = () => fake.rows(profiles).find((row) => row.id === "maria")!

describe("POST /api/booking/materials", () => {
  let token: string

  beforeEach(async () => {
    vi.clearAllMocks()
    process.env.AUTH_SECRET = "test-secret-with-enough-length-32"
    mockPut.mockImplementation(async (pathname: string) => ({
      url: `https://blob.test/${pathname}`,
      pathname,
    }))
    fake.reset()
    fake.seed(profiles, [{ id: "maria", role: "mentee", linkedinUrl: null, githubUrl: "" }])
    fake.seed(bookings, [
      { id: "booking-1", menteeId: "maria", mentorId: "karla" },
      { id: "booking-joao", menteeId: "joao", mentorId: "karla" },
    ])
    token = await signBookingMaterialsToken("maria", "booking-1")
  })

  it("liga currículo, LinkedIn e GitHub à mentoria e completa o perfil vazio", async () => {
    const res = await send(token, { resume: pdfFile(), linkedin: LINKEDIN, github: GITHUB })

    expect(res.status).toBe(201)
    expect(await res.json()).toEqual({ success: true, skippedLinks: [] })

    const [resume] = fake.rows(opportunityResumes)
    expect(resume).toMatchObject({ profileId: "maria", label: "curriculo", isDefault: true })
    expect(resume.fileUrl).toMatch(/^private\/resumes\/maria\//)
    expect(booking()).toMatchObject({
      linkedinUrl: LINKEDIN,
      githubUrl: GITHUB,
      resumeId: resume.id,
    })
    expect(profile()).toMatchObject({
      linkedinUrl: LINKEDIN,
      githubUrl: GITHUB,
      resumeUrl: resume.fileUrl,
    })
    expect(mockAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: "booking_materials_uploaded", targetUserId: "maria" }),
    )
  })

  it("não sobrescreve o perfil, mas entrega o link novo ao mentor", async () => {
    profile().linkedinUrl = "https://www.linkedin.com/in/maria-antiga"

    const res = await send(token, { linkedin: LINKEDIN })

    expect(await res.json()).toEqual({ success: true, skippedLinks: ["LinkedIn"] })
    expect(booking().linkedinUrl).toBe(LINKEDIN)
    expect(profile().linkedinUrl).toBe("https://www.linkedin.com/in/maria-antiga")
  })

  it("não troca o currículo padrão que já existe", async () => {
    profile().resumeUrl = "private/resumes/maria/atual.pdf"

    expect((await send(token, { resume: pdfFile() })).status).toBe(201)
    expect(profile().resumeUrl).toBe("private/resumes/maria/atual.pdf")
    expect(booking().resumeId).toBe(fake.rows(opportunityResumes)[0].id)
  })

  it("um segundo envio complementa o primeiro", async () => {
    await send(token, { linkedin: LINKEDIN })
    await send(token, { github: GITHUB })
    expect(booking()).toMatchObject({ linkedinUrl: LINKEDIN, githubUrl: GITHUB })
  })

  it("recusa a mentoria de outra pessoa", async () => {
    const crossed = await signBookingMaterialsToken("maria", "booking-joao")
    const res = await send(crossed, { resume: pdfFile(), linkedin: LINKEDIN })

    expect(res.status).toBe(404)
    expect(mockPut).not.toHaveBeenCalled()
    expect(fake.rows(bookings).some((row) => row.linkedinUrl)).toBe(false)
  })

  it("recusa token ausente, adulterado ou expirado", async () => {
    const expired = await new SignJWT({ profileId: "maria", bookingId: "booking-1" })
      .setAudience("booking-materials")
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .setProtectedHeader({ alg: "HS256" })
      .sign(new TextEncoder().encode(process.env.AUTH_SECRET))

    for (const invalid of [null, `${token}x`, expired]) {
      expect((await send(invalid, { linkedin: LINKEDIN })).status).toBe(401)
    }
    expect(booking().linkedinUrl).toBeUndefined()
  })

  it.each([
    ["nada preenchido", {}, 400],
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
