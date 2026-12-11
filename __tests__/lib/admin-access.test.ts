import { describe, expect, it } from "vitest"
import {
  ADMIN_NAV,
  canAccessAdminPath,
  getAdminNav,
  isAdminAreaRole,
  legacyMentorPathToAdmin,
} from "@/lib/admin-access"

describe("canAccessAdminPath", () => {
  it("admin acessa qualquer rota de /admin", () => {
    for (const path of ["/admin", "/admin/ads", "/admin/settings", "/admin/mentors", "/admin/sprints/templates"]) {
      expect(canAccessAdminPath("admin", path)).toBe(true)
    }
  })

  it("mentor acessa as seções com os próprios dados", () => {
    for (const path of [
      "/admin",
      "/admin/",
      "/admin/schedule",
      "/admin/slots",
      "/admin/topics",
      "/admin/paid-mentorships",
      "/admin/bookings",
      "/admin/mentees",
      "/admin/opportunities",
      "/admin/sprints",
      "/admin/sprints/123",
      "/admin/profile",
      "/admin/settings",
    ]) {
      expect(canAccessAdminPath("mentor", path), path).toBe(true)
    }
  })

  it("mentor não acessa seções exclusivas do admin", () => {
    for (const path of [
      "/admin/ads",
      "/admin/content",
      "/admin/jobs",
      "/admin/job-alerts",
      "/admin/tips",
      "/admin/tracking",
      "/admin/trilhas",
      "/admin/trilha-enrollments",
      "/admin/selection-processes",
      "/admin/selection-processes/abc",
      "/admin/mentors",
      "/admin/sprints/templates",
      "/admin/sprints/empresa",
    ]) {
      expect(canAccessAdminPath("mentor", path), path).toBe(false)
    }
  })

  it("não confunde prefixos parecidos", () => {
    expect(canAccessAdminPath("mentor", "/admin/slots-extra")).toBe(false)
    expect(canAccessAdminPath("mentor", "/administrator")).toBe(false)
  })

  it("mentorado, RH e visitante não acessam /admin", () => {
    for (const role of ["mentee", "hr", null, undefined]) {
      expect(canAccessAdminPath(role, "/admin")).toBe(false)
      expect(canAccessAdminPath(role, "/admin/bookings")).toBe(false)
    }
  })
})

describe("getAdminNav", () => {
  it("admin vê todos os itens", () => {
    expect(getAdminNav("admin")).toHaveLength(ADMIN_NAV.length)
  })

  it("mentor só vê itens permitidos e todos apontam para rotas liberadas", () => {
    const items = getAdminNav("mentor")
    const hrefs = items.map((i) => i.href)

    expect(hrefs).toEqual(
      expect.arrayContaining([
        "/admin",
        "/admin/schedule",
        "/admin/slots",
        "/admin/topics",
        "/admin/bookings",
        "/admin/mentees",
        "/admin/profile",
        "/admin/settings",
      ]),
    )
    for (const href of ["/admin/ads", "/admin/content", "/admin/jobs", "/admin/mentors", "/admin/tips"]) {
      expect(hrefs).not.toContain(href)
    }
    for (const href of hrefs) {
      expect(canAccessAdminPath("mentor", href), href).toBe(true)
    }
  })

  it("usa o rótulo específico de mentor quando existe", () => {
    const topics = getAdminNav("mentor").find((i) => i.href === "/admin/topics")
    expect(topics?.label).toBe("Temas de Mentoria Gratuita")
  })

  it("todo item do menu do admin é acessível pelo admin", () => {
    for (const item of getAdminNav("admin")) {
      if (item.href.startsWith("/admin")) expect(canAccessAdminPath("admin", item.href)).toBe(true)
    }
  })
})

describe("helpers", () => {
  it("isAdminAreaRole", () => {
    expect(isAdminAreaRole("admin")).toBe(true)
    expect(isAdminAreaRole("mentor")).toBe(true)
    expect(isAdminAreaRole("mentee")).toBe(false)
    expect(isAdminAreaRole("hr")).toBe(false)
  })

  it("legacyMentorPathToAdmin converte rotas antigas de /mentor", () => {
    expect(legacyMentorPathToAdmin(undefined)).toBe("/admin")
    expect(legacyMentorPathToAdmin([])).toBe("/admin")
    expect(legacyMentorPathToAdmin(["slots"])).toBe("/admin/slots")
    expect(legacyMentorPathToAdmin(["sprints", "abc"])).toBe("/admin/sprints/abc")
  })
})
