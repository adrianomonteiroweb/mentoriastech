import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

// --- Hoisted mocks ---
const { mockSelectLimit, mockInsertValues, mockReturning, mockRateLimit } = vi.hoisted(() => ({
  mockSelectLimit: vi.fn(),
  mockInsertValues: vi.fn(),
  mockReturning: vi.fn(),
  mockRateLimit: vi.fn().mockResolvedValue(undefined),
}))

vi.mock("@/lib/db", () => {
  const tbl = (name: string) => new Proxy({}, { get: (_t, p) => `${name}.${String(p)}` })
  return {
    db: {
      select: vi.fn(() => {
        const builder = {
          from: () => builder,
          where: () => builder,
          limit: () => mockSelectLimit(),
        }
        return builder
      }),
      insert: vi.fn(() => ({
        values: (v: unknown) => {
          mockInsertValues(v)
          return { returning: () => mockReturning() }
        },
      })),
    },
    contentItems: tbl("contentItems"),
    contentCategories: tbl("contentCategories"),
  }
})

vi.mock("drizzle-orm", () => ({
  eq: (...args: unknown[]) => ({ eq: args }),
  or: (...args: unknown[]) => ({ or: args }),
  sql: (strings: TemplateStringsArray, ...values: unknown[]) => ({ sql: strings.join("?"), values }),
}))

vi.mock("@/lib/db/mappers", () => ({
  toContentItem: (x: unknown) => x,
}))

vi.mock("@/lib/utils/tool-rate-limit", () => {
  class ToolRateLimitError extends Error {
    status = 429
  }
  return { enforceToolRateLimit: mockRateLimit, ToolRateLimitError }
})

import { POST } from "@/app/api/public/content/route"
import { ToolRateLimitError } from "@/lib/utils/tool-rate-limit"

const BOT_ID = "22222222-2222-4222-8222-222222222222"
const CATEGORY_ID = "33333333-3333-4333-8333-333333333333"

const videoPayload = {
  title: "Como montar um portfólio",
  description: "Dicas práticas",
  content_type: "video",
  url: "https://www.youtube.com/watch?v=abc123",
  category: "Carreira",
}

function makeRequest(body: unknown, headers: Record<string, string> = {}) {
  return new Request("http://localhost/api/public/content", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  })
}

describe("POST /api/public/content", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.JOBS_BOT_PROFILE_ID = BOT_ID
    delete process.env.CONTENT_BOT_PROFILE_ID
    delete process.env.PUBLIC_POST_DAILY_LIMIT
    mockRateLimit.mockResolvedValue(undefined)
    mockReturning.mockResolvedValue([{ id: "content-1", isPublished: true }])
  })

  afterEach(() => {
    delete process.env.JOBS_BOT_PROFILE_ID
    delete process.env.CONTENT_BOT_PROFILE_ID
  })

  it("publica o conteudo (201) resolvendo a categoria pelo nome", async () => {
    mockSelectLimit
      .mockResolvedValueOnce([{ id: CATEGORY_ID }]) // categoria
      .mockResolvedValueOnce([]) // dedupe por url

    const res = await POST(makeRequest(videoPayload))
    expect(res.status).toBe(201)

    const values = mockInsertValues.mock.calls[0][0]
    expect(values.isPublished).toBe(true)
    expect(values.categoryId).toBe(CATEGORY_ID)
    expect(values.createdBy).toBe(BOT_ID)
    expect(values.contentType).toBe("video")
    expect(mockRateLimit).toHaveBeenCalledWith(expect.any(Request), "public_content_post", 500)
  })

  it("prefere CONTENT_BOT_PROFILE_ID como autor", async () => {
    process.env.CONTENT_BOT_PROFILE_ID = "44444444-4444-4444-8444-444444444444"
    mockSelectLimit.mockResolvedValueOnce([{ id: CATEGORY_ID }]).mockResolvedValueOnce([])

    await POST(makeRequest(videoPayload))
    expect(mockInsertValues.mock.calls[0][0].createdBy).toBe(process.env.CONTENT_BOT_PROFILE_ID)
  })

  it("aceita article sem url (com article_body) e category_id", async () => {
    mockSelectLimit.mockResolvedValueOnce([{ id: CATEGORY_ID }])

    const res = await POST(
      makeRequest({
        title: "Artigo",
        content_type: "article",
        article_body: "# Titulo\n\nTexto",
        category_id: CATEGORY_ID,
      }),
    )
    expect(res.status).toBe(201)
    expect(mockInsertValues.mock.calls[0][0].url).toBeNull()
  })

  it("retorna 400 quando falta url em video", async () => {
    const { url: _url, ...semUrl } = videoPayload
    const res = await POST(makeRequest(semUrl))
    expect(res.status).toBe(400)
  })

  it("retorna 400 quando article nao tem article_body", async () => {
    const res = await POST(
      makeRequest({ title: "Artigo", content_type: "article", category: "Carreira" }),
    )
    expect(res.status).toBe(400)
  })

  it("retorna 400 para url nao http(s)", async () => {
    const res = await POST(makeRequest({ ...videoPayload, url: "ftp://example.com/x" }))
    expect(res.status).toBe(400)
  })

  it("retorna 400 sem categoria", async () => {
    const { category: _c, ...semCategoria } = videoPayload
    const res = await POST(makeRequest(semCategoria))
    expect(res.status).toBe(400)
  })

  it("retorna 400 quando a categoria nao existe", async () => {
    mockSelectLimit.mockResolvedValueOnce([])

    const res = await POST(makeRequest(videoPayload))
    expect(res.status).toBe(400)
    expect(mockInsertValues).not.toHaveBeenCalled()
  })

  it("retorna 409 quando a url ja existe", async () => {
    mockSelectLimit
      .mockResolvedValueOnce([{ id: CATEGORY_ID }])
      .mockResolvedValueOnce([{ id: "content-existente" }])

    const res = await POST(makeRequest(videoPayload))
    expect(res.status).toBe(409)
    expect(mockInsertValues).not.toHaveBeenCalled()
  })

  it("retorna 413 quando o corpo passa de 32 KB", async () => {
    const res = await POST(
      makeRequest({ ...videoPayload, description: "a".repeat(33 * 1024) }),
    )
    expect(res.status).toBe(413)
  })

  it("retorna 429 quando o rate limit estoura", async () => {
    mockRateLimit.mockRejectedValueOnce(new ToolRateLimitError("limite"))

    const res = await POST(makeRequest(videoPayload))
    expect(res.status).toBe(429)
    expect(mockInsertValues).not.toHaveBeenCalled()
  })

  it("retorna 500 sem perfil bot configurado", async () => {
    delete process.env.JOBS_BOT_PROFILE_ID

    const res = await POST(makeRequest(videoPayload))
    expect(res.status).toBe(500)
    expect(mockInsertValues).not.toHaveBeenCalled()
  })
})
