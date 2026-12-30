// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

const { mockPut } = vi.hoisted(() => ({ mockPut: vi.fn() }))

vi.mock("@/lib/db", async () => ({
  ...(await import("@/lib/db/schema")),
  db: (await import("../helpers/fake-db")).fake.db,
}))
vi.mock("@vercel/blob", () => ({ put: mockPut, get: vi.fn(), list: vi.fn(), del: vi.fn() }))

import { POST } from "@/app/api/booking/draft/extras-file/route"
import { signBookingDraftToken } from "@/lib/auth/booking-draft-token"
import { bookingDrafts, mentoringTopics } from "@/lib/db/schema"
import { fake, pdfFile } from "../helpers/fake-db"

const DRAFT = "11111111-1111-4111-8111-111111111111"
const TOPIC = "33333333-3333-4333-8333-333333333333"

function send(token: string | null, fieldId: string, file = pdfFile()) {
  const body = new FormData()
  body.set("fieldId", fieldId)
  body.set("file", file)
  return POST(
    new Request("http://localhost/api/booking/draft/extras-file", {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body,
    }),
  )
}

describe("POST /api/booking/draft/extras-file", () => {
  let token: string

  beforeEach(async () => {
    vi.clearAllMocks()
    process.env.AUTH_SECRET = "test-secret-with-enough-length-32"
    mockPut.mockImplementation(async (pathname: string) => ({
      url: `https://blob.test/${pathname}`,
      pathname,
    }))
    fake.reset()
    fake.seed(mentoringTopics, [
      {
        id: TOPIC,
        requiresMaterials: false,
        extras: [
          { id: "nivel", label: "Nível", type: "text" },
          { id: "redacao", label: "Redação", type: "file" },
        ],
      },
    ])
    fake.seed(bookingDrafts, [
      { id: DRAFT, answers: { topicId: TOPIC, topic: "Inglês" }, topicContext: { nivel: "Básico" } },
    ])
    token = await signBookingDraftToken(DRAFT)
  })

  it("guarda o arquivo sem perder as outras respostas", async () => {
    const res = await send(token, "redacao")

    expect(res.status).toBe(200)
    const { url } = await res.json()
    expect(url).toContain(`booking-extras/${DRAFT}/`)
    expect(fake.rows(bookingDrafts)[0].topicContext).toEqual({ nivel: "Básico", redacao: url })
  })

  it.each([
    ["sem token", null, "redacao", pdfFile(), 401],
    ["campo que não é de arquivo", "ok", "nivel", pdfFile(), 400],
    ["campo que o tema não tem", "ok", "outro", pdfFile(), 400],
    ["arquivo acima de 4 MB", "ok", "redacao", pdfFile("x.pdf", 4 * 1024 * 1024 + 1), 413],
  ])("recusa %s", async (_case, access, fieldId, file, status) => {
    expect((await send(access && token, fieldId, file)).status).toBe(status)
    expect(mockPut).not.toHaveBeenCalled()
  })
})
