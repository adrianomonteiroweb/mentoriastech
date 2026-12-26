import { describe, expect, it } from "vitest"
import { slugify } from "@/lib/groups/slug"
import { getGroupAvailability } from "@/lib/groups/status"
import { safeNextPath, withNext } from "@/lib/utils/safe-next"

describe("getGroupAvailability", () => {
  const group = { status: "open" as const, maxMembers: 3 }

  it("mostra as vagas livres do grupo aberto", () => {
    expect(getGroupAvailability({ ...group, memberCount: 2 })).toEqual({
      isOpen: true,
      label: "Aberto",
      detail: "1 vaga livre de 3",
    })
  })

  it("fecha quando as vagas acabam ou os pedidos são pausados", () => {
    expect(getGroupAvailability({ ...group, memberCount: 3 })).toMatchObject({
      isOpen: false,
      detail: "vagas preenchidas",
    })
    expect(getGroupAvailability({ ...group, status: "closed", memberCount: 0 })).toMatchObject({
      isOpen: false,
      detail: "novos pedidos pausados",
    })
  })
})

describe("safeNextPath", () => {
  it("aceita só caminhos de grupos e de Minhas Mentorias", () => {
    expect(safeNextPath("/minhas-mentorias/grupos")).toBe("/minhas-mentorias/grupos")
    expect(safeNextPath("/grupos/eventos/abc-1")).toBe("/grupos/eventos/abc-1")
    for (const path of ["https://x.com", "//x.com", "/\\x.com", "/admin", "/grupos/../admin", null]) {
      expect(safeNextPath(path)).toBeNull()
    }
  })

  it("preserva os parâmetros existentes", () => {
    expect(withNext("/a?email=b", "/grupos/c")).toBe("/a?email=b&next=%2Fgrupos%2Fc")
  })
})

it("slugify remove acentos e símbolos", () => {
  expect(slugify("Conversação: Inglês!")).toBe("conversacao-ingles")
})
