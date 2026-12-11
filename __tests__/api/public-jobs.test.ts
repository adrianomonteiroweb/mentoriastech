import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"

// --- Hoisted mocks ---
const { mockSelectLimit, mockInsertValues, mockBatch, mockRateLimit } = vi.hoisted(() => ({
  mockSelectLimit: vi.fn(),
  mockInsertValues: vi.fn(),
  mockBatch: vi.fn().mockResolvedValue(undefined),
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
          return Promise.resolve()
        },
      })),
      batch: mockBatch,
    },
    jobs: tbl("jobs"),
  }
})

vi.mock("@/lib/db/job-taxonomy", () => ({
  resolveJobCompanyId: vi.fn().mockResolvedValue("company-1"),
  buildSyncJobStacksStatement: vi.fn(() => ({ stmt: "stacks" })),
}))

vi.mock("@/lib/db/mappers", () => ({
  toJob: (x: unknown) => x,
}))

vi.mock("@/lib/utils/tool-rate-limit", () => {
  class ToolRateLimitError extends Error {
    status = 429
  }
  return { enforceToolRateLimit: mockRateLimit, ToolRateLimitError }
})

import { POST } from "@/app/api/public/jobs/route"
import { ToolRateLimitError } from "@/lib/utils/tool-rate-limit"

const BOT_ID = "11111111-1111-4111-8111-111111111111"

const validPayload = {
  title: "Desenvolvedor Backend Node.js",
  application_url: "https://example.com/vagas/123",
  recommendation_note: "Vaga remota com bom processo seletivo.",
  company: "Empresa X",
  stack_tags: ["node", "postgres"],
}

function makeRequest(body: unknown, headers: Record<string, string> = {}) {
  const raw = typeof body === "string" ? body : JSON.stringify(body)
  return new Request("http://localhost/api/public/jobs", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: raw,
  })
}

describe("POST /api/public/jobs", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    process.env.JOBS_BOT_PROFILE_ID = BOT_ID
    delete process.env.PUBLIC_POST_DAILY_LIMIT
    mockRateLimit.mockResolvedValue(undefined)
    mockBatch.mockResolvedValue(undefined)
  })

  afterEach(() => {
    delete process.env.JOBS_BOT_PROFILE_ID
  })

  it("publica a vaga como aprovada (201)", async () => {
    mockSelectLimit
      .mockResolvedValueOnce([]) // dedupe
      .mockResolvedValueOnce([{ id: "job-1", status: "approved" }]) // releitura

    const res = await POST(makeRequest(validPayload))
    expect(res.status).toBe(201)

    const values = mockInsertValues.mock.calls[0][0]
    expect(values.status).toBe("approved")
    expect(values.approvedAt).toBeInstanceOf(Date)
    expect(values.postedBy).toBe(BOT_ID)
    expect(values.applicationUrl).toBe(validPayload.application_url)
    expect(mockBatch).toHaveBeenCalledTimes(1)
    expect(mockRateLimit).toHaveBeenCalledWith(expect.any(Request), "public_jobs_post", 500)
  })

  it("respeita PUBLIC_POST_DAILY_LIMIT", async () => {
    process.env.PUBLIC_POST_DAILY_LIMIT = "50"
    mockSelectLimit.mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: "job-1" }])

    await POST(makeRequest(validPayload))
    expect(mockRateLimit).toHaveBeenCalledWith(expect.any(Request), "public_jobs_post", 50)
  })

  it("retorna 400 para payload invalido", async () => {
    const res = await POST(makeRequest({ title: "x" }))
    expect(res.status).toBe(400)
    expect(mockInsertValues).not.toHaveBeenCalled()
  })

  it("retorna 400 para campo desconhecido (schema estrito)", async () => {
    const res = await POST(makeRequest({ ...validPayload, extra: true }))
    expect(res.status).toBe(400)
  })

  it("retorna 400 para JSON malformado", async () => {
    const res = await POST(makeRequest("{nao-json"))
    expect(res.status).toBe(400)
  })

  it("retorna 409 quando application_url ja existe", async () => {
    mockSelectLimit.mockResolvedValueOnce([{ id: "job-existente" }])

    const res = await POST(makeRequest(validPayload))
    expect(res.status).toBe(409)
    expect(mockInsertValues).not.toHaveBeenCalled()
  })

  it("retorna 413 quando o corpo passa de 32 KB", async () => {
    const big = { ...validPayload, description: "a".repeat(33 * 1024) }
    const res = await POST(makeRequest(big))
    expect(res.status).toBe(413)
    expect(mockInsertValues).not.toHaveBeenCalled()
  })

  it("retorna 413 pelo Content-Length declarado", async () => {
    const res = await POST(makeRequest(validPayload, { "content-length": String(40 * 1024) }))
    expect(res.status).toBe(413)
    expect(mockRateLimit).not.toHaveBeenCalled()
  })

  it("retorna 429 quando o rate limit estoura", async () => {
    mockRateLimit.mockRejectedValueOnce(new ToolRateLimitError("limite"))

    const res = await POST(makeRequest(validPayload))
    expect(res.status).toBe(429)
    expect(mockInsertValues).not.toHaveBeenCalled()
  })

  it("retorna 500 sem JOBS_BOT_PROFILE_ID", async () => {
    delete process.env.JOBS_BOT_PROFILE_ID

    const res = await POST(makeRequest(validPayload))
    expect(res.status).toBe(500)
    expect(mockInsertValues).not.toHaveBeenCalled()
  })
})
