import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db", () => ({ db: {}, bookings: {} }))

import {
  addOneMonth,
  evaluateRequestLimit,
  requestLimitMessage,
  toBrazilDate,
} from "@/lib/booking/request-limit"

const evaluate = (
  today: string,
  requestDates: string[] = [],
  completedSessionDates: string[] = [],
) => evaluateRequestLimit({ today, requestDates, completedSessionDates })

describe("limite de solicitações", () => {
  it("permite 3 por mês do calendário e libera no dia 1º", () => {
    expect(evaluate("2026-11-20", ["2026-11-01", "2026-11-02"])).toMatchObject({
      allowed: true,
      remaining: 1,
    })
    const full = ["2026-11-01", "2026-11-02", "2026-11-03"]
    expect(evaluate("2026-11-30", full)).toMatchObject({
      allowed: false,
      reason: "monthly_limit",
      availableAt: "2026-12-01",
    })
    expect(evaluate("2026-12-01", full)).toMatchObject({ allowed: true, remaining: 3 })
  })

  it("após uma mentoria concluída, espera 1 mês contado da data da sessão", () => {
    expect(evaluate("2026-12-09", [], ["2026-11-10"])).toMatchObject({
      allowed: false,
      reason: "cooldown",
      availableAt: "2026-12-10",
    })
    expect(evaluate("2026-12-10", [], ["2026-11-10"]).allowed).toBe(true)
  })

  it("vale a sessão mais recente, mesmo concluída antes da data marcada", () => {
    expect(evaluate("2026-11-15", [], ["2026-09-01", "2026-11-28"]).availableAt).toBe("2026-12-15")
  })

  it("ajusta o fim do mês e a virada do ano", () => {
    expect(addOneMonth("2027-01-31")).toBe("2027-02-28")
    expect(addOneMonth("2026-12-10")).toBe("2027-01-10")
  })

  it("usa o dia de Brasília", () => {
    expect(toBrazilDate(new Date("2026-12-01T02:30:00Z"))).toBe("2026-11-30")
  })

  it("explica quando a pessoa pode solicitar de novo", () => {
    expect(requestLimitMessage(evaluate("2026-12-09", [], ["2026-11-10"]))).toContain(
      "a partir de 10/12/2026",
    )
    expect(requestLimitMessage(evaluate("2026-12-09"))).toBe("")
  })
})
