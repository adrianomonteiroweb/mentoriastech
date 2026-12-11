// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

// Foto de perfil dos mentores: admin e mentor enviam a própria foto; só o
// admin troca a de outro mentor. Tipos e tamanho são validados.

const h = vi.hoisted(() => ({
  selectQueue: [] as unknown[][],
  updates: [] as unknown[],
  requireRole: vi.fn(),
  put: vi.fn(),
  del: vi.fn(),
}))

vi.mock("@/lib/db", () => {
  const table = (name: string) => new Proxy({}, { get: (_t, p) => `${name}.${String(p)}` })
  const select = () => {
    const b: Record<string, unknown> = {}
    for (const m of ["from", "where"]) b[m] = () => b
    b.limit = () => Promise.resolve(h.selectQueue.shift() ?? [])
    return b
  }
  const update = () => {
    const b: Record<string, unknown> = {}
    b.set = (v: unknown) => {
      h.updates.push(v)
      return b
    }
    b.where = () => Promise.resolve([])
    return b
  }
  return { db: { select: vi.fn(select), update: vi.fn(update) }, profiles: table("profiles") }
})

vi.mock("@vercel/blob", () => ({ put: h.put, del: h.del, get: vi.fn(), list: vi.fn() }))

vi.mock("@/lib/utils/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/utils/auth")>()
  return { ...actual, requireRole: h.requireRole }
})

import { DELETE, POST } from "@/app/api/profile/avatar/route"

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0])

function upload(file: File | null, query = "") {
  const form = new FormData()
  if (file) form.append("file", file)
  return new Request(`http://localhost/api/profile/avatar${query}`, { method: "POST", body: form })
}

beforeEach(() => {
  vi.clearAllMocks()
  h.selectQueue.length = 0
  h.updates.length = 0
  h.requireRole.mockResolvedValue({ id: "mentor-1", role: "mentor" })
  h.put.mockResolvedValue({ url: "https://blob/avatars/mentor-1/new.png", pathname: "avatars/mentor-1/new.png" })
})

describe("POST /api/profile/avatar", () => {
  it("exige admin ou mentor", async () => {
    h.requireRole.mockRejectedValue(Object.assign(new Error("Acesso nao autorizado"), { status: 403 }))
    const res = await POST(upload(new File([PNG_BYTES], "a.png", { type: "image/png" })))
    expect(res.status).toBe(403)
    expect(h.requireRole).toHaveBeenCalledWith("admin", "mentor")
  })

  it("salva a foto do mentor e apaga a anterior", async () => {
    h.selectQueue.push([{ avatarUrl: "https://blob/avatars/mentor-1/old.png" }])

    const res = await POST(upload(new File([PNG_BYTES], "foto.png", { type: "image/png" })))

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ data: { avatar_url: "https://blob/avatars/mentor-1/new.png" } })
    expect(h.put).toHaveBeenCalledWith(expect.stringMatching(/^avatars\/mentor-1\//), expect.anything(), expect.anything())
    expect(h.updates).toContainEqual(expect.objectContaining({ avatarUrl: "https://blob/avatars/mentor-1/new.png" }))
    expect(h.del).toHaveBeenCalledWith("https://blob/avatars/mentor-1/old.png")
  })

  it("400 sem arquivo", async () => {
    const res = await POST(upload(null))
    expect(res.status).toBe(400)
  })

  it("rejeita tipo não permitido", async () => {
    h.selectQueue.push([{ avatarUrl: null }])
    const res = await POST(upload(new File(["%PDF-1.4"], "a.pdf", { type: "application/pdf" })))
    expect(res.status).toBe(415)
    expect(h.put).not.toHaveBeenCalled()
  })

  it("rejeita imagem com assinatura falsa", async () => {
    h.selectQueue.push([{ avatarUrl: null }])
    const res = await POST(upload(new File(["not a png"], "a.png", { type: "image/png" })))
    expect(res.status).toBe(415)
  })

  it("rejeita imagem acima de 2 MB", async () => {
    h.selectQueue.push([{ avatarUrl: null }])
    const big = new Uint8Array(2 * 1024 * 1024 + 1)
    big.set(PNG_BYTES)
    const res = await POST(upload(new File([big], "a.png", { type: "image/png" })))
    expect(res.status).toBe(413)
  })

  it("mentor não troca a foto de outro mentor", async () => {
    const res = await POST(upload(new File([PNG_BYTES], "a.png", { type: "image/png" }), "?profileId=mentor-2"))
    expect(res.status).toBe(403)
    expect(h.put).not.toHaveBeenCalled()
  })

  it("admin troca a foto de um mentor", async () => {
    h.requireRole.mockResolvedValue({ id: "admin-1", role: "admin" })
    h.selectQueue.push([{ id: "mentor-2", role: "mentor" }], [{ avatarUrl: null }])

    const res = await POST(upload(new File([PNG_BYTES], "a.png", { type: "image/png" }), "?profileId=mentor-2"))

    expect(res.status).toBe(200)
    expect(h.put).toHaveBeenCalledWith(expect.stringMatching(/^avatars\/mentor-2\//), expect.anything(), expect.anything())
  })

  it("admin não troca foto de mentorado", async () => {
    h.requireRole.mockResolvedValue({ id: "admin-1", role: "admin" })
    h.selectQueue.push([{ id: "mentee-1", role: "mentee" }])

    const res = await POST(upload(new File([PNG_BYTES], "a.png", { type: "image/png" }), "?profileId=mentee-1"))
    expect(res.status).toBe(404)
  })
})

describe("DELETE /api/profile/avatar", () => {
  it("remove a foto atual", async () => {
    h.selectQueue.push([{ avatarUrl: "https://blob/avatars/mentor-1/old.png" }])

    const res = await DELETE(new Request("http://localhost/api/profile/avatar", { method: "DELETE" }))

    expect(res.status).toBe(200)
    expect(h.updates).toContainEqual(expect.objectContaining({ avatarUrl: null }))
    expect(h.del).toHaveBeenCalledWith("https://blob/avatars/mentor-1/old.png")
  })
})
