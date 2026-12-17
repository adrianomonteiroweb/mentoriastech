// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

const { actor, mockList, mockAudit } = vi.hoisted(() => {
  return {
    actor: { current: { id: "", role: "" } },
    mockList: vi.fn(),
    mockAudit: vi.fn(),
  }
})

vi.mock("@/lib/db", async () => ({
  ...(await import("@/lib/db/schema")),
  db: (await import("../helpers/fake-db")).fake.db,
}))
vi.mock("@vercel/blob", () => ({ put: vi.fn(), get: vi.fn(), list: mockList, del: vi.fn() }))
vi.mock("@/lib/audit", () => ({ logAuditEvent: mockAudit }))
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

import { GET as downloadLinkedinPdf } from "@/app/api/admin/mentees/[id]/linkedin-pdf/route"
import { GET as downloadResume } from "@/app/api/admin/mentees/[id]/resume/route"
import { GET as listResumes } from "@/app/api/admin/mentees/[id]/resumes/route"
import { bookings, opportunityResumes, profiles } from "@/lib/db/schema"
import { fake } from "../helpers/fake-db"

const DEFAULT_PDF = "private/resumes/maria/padrao.pdf"
const BOOKING_PDF = "private/resumes/maria/da-mentoria.pdf"
const BASE = "http://localhost/api/admin/mentees/maria"
const params = { params: Promise.resolve({ id: "maria" }) }

const as = (id: string, role: string) => {
  actor.current = { id, role }
}

const list = () => listResumes(new Request(`${BASE}/resumes`), params)
const linkedinPdf = () => downloadLinkedinPdf(new Request(`${BASE}/linkedin-pdf`), params)
/** Segue o redirecionamento assinado, como o navegador faz. */
async function download(query = "") {
  const res = await downloadResume(new Request(`${BASE}/resume${query}`), params)
  const location = res.headers.get("location")
  return location ? downloadResume(new Request(location), params) : res
}

describe("mentor não admin e os materiais dos seus mentorados", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.RESUME_DOWNLOAD_SIGNING_SECRET = "test-secret"
    mockList.mockImplementation(async ({ prefix }: { prefix: string }) => ({
      blobs: [{ pathname: prefix, url: `https://blob.test/${prefix}`, downloadUrl: prefix }],
    }))
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => new Response(`conteudo de ${url}`)),
    )
    fake.reset()
    fake.seed(profiles, [
      {
        id: "maria",
        role: "mentee",
        resumeUrl: DEFAULT_PDF,
        linkedinPdfUrl: "private/linkedin/maria/perfil.pdf",
      },
    ])
    fake.seed(bookings, [
      { id: "b1", menteeId: "maria", mentorId: "karla" },
      { id: "b2", menteeId: "joao", mentorId: "outro-mentor" },
    ])
    fake.seed(opportunityResumes, [
      { id: "r1", profileId: "maria", label: "Padrão", fileUrl: DEFAULT_PDF, createdAt: new Date() },
      {
        id: "r2",
        profileId: "maria",
        label: "Da mentoria",
        fileUrl: BOOKING_PDF,
        createdAt: new Date(),
      },
      {
        id: "r-joao",
        profileId: "joao",
        label: "Outro",
        fileUrl: "private/resumes/joao/cv.pdf",
        createdAt: new Date(),
      },
    ])
    as("karla", "mentor")
  })

  it("lista todos os currículos e o PDF do LinkedIn", async () => {
    const res = await list()
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.data.map((resume: { resume_id: string }) => resume.resume_id)).toEqual(["r1", "r2"])
    expect(json.linkedin_pdf_url).toBe("/api/admin/mentees/maria/linkedin-pdf")
  })

  it("baixa o currículo padrão e o enviado com a mentoria, com auditoria", async () => {
    const current = await download()
    expect(current.status).toBe(200)
    expect(await current.text()).toContain(DEFAULT_PDF)

    const fromBooking = await download("?resumeId=r2")
    expect(fromBooking.status).toBe(200)
    expect(await fromBooking.text()).toContain(BOOKING_PDF)

    expect(mockAudit).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: "karla",
        action: "resume_downloaded",
        metadata: { scope: "mentor" },
      }),
    )
  })

  it("baixa o PDF do LinkedIn", async () => {
    const res = await linkedinPdf()
    expect(res.status).toBe(200)
    expect(res.headers.get("content-disposition")).toContain("linkedin.pdf")
  })

  it("não alcança o currículo de outra pessoa trocando o resumeId", async () => {
    expect((await download("?resumeId=r-joao")).status).toBe(404)
  })

  it("mentor sem mentoria com a pessoa recebe 404 em tudo", async () => {
    as("outro-mentor", "mentor")
    for (const res of [await list(), await download(), await download("?resumeId=r2"), await linkedinPdf()]) {
      expect(res.status).toBe(404)
    }
    expect(mockList).not.toHaveBeenCalled()
  })

  it("mentorado não usa as rotas do mentor", async () => {
    as("joao", "mentee")
    for (const res of [await list(), await download(), await linkedinPdf()]) {
      expect(res.status).toBe(403)
    }
  })

  it("admin mantém o acesso total; RH vê currículos, mas não o PDF do LinkedIn", async () => {
    as("admin-1", "admin")
    expect((await download("?resumeId=r2")).status).toBe(200)
    expect((await linkedinPdf()).status).toBe(200)

    as("hr-1", "hr")
    expect((await download()).status).toBe(200)
    expect((await (await list()).json()).linkedin_pdf_url).toBeNull()
    expect((await linkedinPdf()).status).toBe(403)
  })
})
