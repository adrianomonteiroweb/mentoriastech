import { readFileSync, readdirSync, statSync } from "fs"
import path from "path"
import { describe, expect, it } from "vitest"
import { canAccessAdminPath } from "@/lib/admin-access"

// Garante que nenhuma página nova de /admin fique acessível a mentores por
// engano: toda página fora do route group (admin-only) precisa estar liberada
// para mentor em lib/admin-access.ts, e toda página dentro dele precisa estar
// bloqueada.

const ADMIN_DIR = path.resolve(__dirname, "../app/(dashboard)/admin")
const ADMIN_ONLY_GROUP = "(admin-only)"

function collectPages(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry)
    if (statSync(full).isDirectory()) return collectPages(full)
    return entry === "page.tsx" ? [full] : []
  })
}

function toRoute(file: string) {
  const relative = path.relative(ADMIN_DIR, path.dirname(file))
  const segments = relative
    .split(path.sep)
    .filter((s) => s && !(s.startsWith("(") && s.endsWith(")")))
    .map((s) => (s.startsWith("[") ? "sample-id" : s))
  return ["/admin", ...segments].join("/")
}

const pages = collectPages(ADMIN_DIR)

describe("route groups da área /admin", () => {
  it("encontra páginas nos dois grupos", () => {
    expect(pages.some((p) => p.includes(ADMIN_ONLY_GROUP))).toBe(true)
    expect(pages.some((p) => !p.includes(ADMIN_ONLY_GROUP))).toBe(true)
  })

  it.each(pages.filter((p) => !p.includes(ADMIN_ONLY_GROUP)).map((p) => [toRoute(p)]))(
    "%s (compartilhada) está liberada para mentor",
    (route) => {
      expect(canAccessAdminPath("mentor", route)).toBe(true)
    },
  )

  it.each(pages.filter((p) => p.includes(ADMIN_ONLY_GROUP)).map((p) => [toRoute(p)]))(
    "%s (admin-only) está bloqueada para mentor",
    (route) => {
      expect(canAccessAdminPath("mentor", route)).toBe(false)
    },
  )

  it("o layout do grupo (admin-only) exige role admin", () => {
    const layout = readFileSync(path.join(ADMIN_DIR, ADMIN_ONLY_GROUP, "layout.tsx"), "utf8")
    expect(layout).toMatch(/profile\.role !== "admin"/)
  })

  it("o layout de /admin aceita apenas admin e mentor", () => {
    const layout = readFileSync(path.join(ADMIN_DIR, "layout.tsx"), "utf8")
    expect(layout).toMatch(/isAdminAreaRole\(profile\.role\)/)
  })
})
