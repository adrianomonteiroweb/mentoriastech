import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db", () => ({ db: {}, communityGroups: {} }))
vi.mock("@/lib/audit", () => ({ logAuditEvent: vi.fn() }))
vi.mock("@/lib/groups/events", () => ({ isUuid: () => true }))
vi.mock("@/lib/utils/public-post", () => ({ PublicPostError: class extends Error {} }))
vi.mock("@/lib/groups/errors", () => ({ GroupError: class extends Error {}, groupErrorResponse: vi.fn() }))

import { buildEventMessage } from "@/lib/groups/event-message"
import { getEventStatus, NO_PLACE_REASON, NOT_ENOUGH_REASON } from "@/lib/groups/event-status"
import { getCheckinWindow, toEventDateAndTime, toEventInstant, weeklyDates } from "@/lib/groups/event-time"
import { formatPlace, getMapUrl } from "@/lib/groups/place-format"
import { toApiEvent } from "@/lib/groups/public-api"
import {
  eventSchema, placeSchema, publicCancelSchema, publicEventCreateSchema, publicEventUpdateSchema, publicGroupUpdateSchema,
} from "@/lib/groups/schemas"

const startsAt = toEventInstant("2027-01-06", "19:00")
const at = (hoursBefore: number) => new Date(startsAt.getTime() - hoursBefore * 3_600_000)
const place = {
  id: "p", name: "Shopping Central", meetingPoint: "praça de alimentação", address: "Rua A, 100",
  neighborhood: "Aldeota", mapUrl: null,
}
const event = {
  format: "online" as const,
  placeId: null,
  startsAt,
  durationMinutes: 60,
  minParticipants: 3,
  maxParticipants: 5,
  checkinOpensAt: at(24),
  checkinClosesAt: at(1),
  cancelledAt: null,
  cancelReason: null,
  finalizedAt: null,
  checkinCount: 0,
}

describe("horários", () => {
  it("usa Fortaleza e volta à mesma data", () => {
    expect(startsAt.toISOString()).toBe("2027-01-06T22:00:00.000Z")
    expect(toEventDateAndTime(toEventInstant("2027-01-06", "23:30"))).toEqual({ date: "2027-01-06", time: "23:30" })
  })

  it("abre 24h antes, ou na hora, e encerra 1h antes", () => {
    expect(getCheckinWindow(startsAt, at(72))).toEqual({ checkinOpensAt: at(24), checkinClosesAt: at(1) })
    expect(getCheckinWindow(startsAt, at(5)).checkinOpensAt).toEqual(at(5))
  })

  it("repete por semana e pula feriado, menos na primeira data", () => {
    const holidays = ["2026-12-25", "2027-01-01"]
    expect(weeklyDates("2026-12-25", 3, (date) => holidays.includes(date))).toEqual({
      dates: ["2026-12-25", "2027-01-08"],
      skipped: ["2027-01-01"],
    })
  })
})

describe("getEventStatus", () => {
  const status = (changes: object, hoursBefore: number) =>
    getEventStatus({ ...event, ...changes }, at(hoursBefore))

  it("nasce à confirmar e só confirma com o mínimo", () => {
    expect(status({}, 48)).toMatchObject({ key: "pending", checkin: "not_open" })
    expect(status({ checkinCount: 1 }, 10)).toMatchObject({ key: "pending", checkin: "open", detail: "faltam 2 check-ins" })
    expect(status({ checkinCount: 3 }, 10)).toMatchObject({ key: "confirmed", checkin: "open", isFull: false })
    expect(status({ checkinCount: 5 }, 10)).toMatchObject({ detail: "vagas preenchidas", isFull: true })
  })

  it("encerra 1 hora antes, mesmo sem ninguém ter aberto a página", () => {
    expect(status({ checkinCount: 2 }, 1)).toMatchObject({ key: "cancelled", detail: NOT_ENOUGH_REASON })
    expect(status({ checkinCount: 3 }, 1)).toMatchObject({ key: "confirmed", checkin: "closed" })
  })

  it("depois do encerramento, uma saída não muda o resultado", () => {
    expect(status({ checkinCount: 2, finalizedAt: at(1) }, 0)).toMatchObject({ key: "confirmed" })
    expect(status({ checkinCount: 2, finalizedAt: at(1) }, -1)).toMatchObject({ key: "done" })
  })

  it("sem local, não abre o check-in e cancela no prazo", () => {
    const pending = { format: "in_person", checkinCount: 0 }
    expect(status(pending, 10)).toMatchObject({ key: "pending", checkin: "not_open", detail: "local a definir" })
    expect(status(pending, 1)).toMatchObject({ key: "cancelled", detail: NO_PLACE_REASON })
    expect(status({ ...pending, placeId: "p" }, 10)).toMatchObject({ checkin: "open" })
  })

  it("mostra o motivo do cancelamento", () => {
    expect(status({ checkinCount: 5, cancelledAt: at(3), cancelReason: "chuva" }, 2)).toMatchObject({
      key: "cancelled",
      detail: "chuva",
    })
  })
})

describe("validação", () => {
  const input = {
    title: "Viagens", format: "online", date: "2027-01-06", time: "19:00",
    duration_minutes: 60, min_participants: 3, max_participants: 10,
  }

  it("recusa limites, datas e locais inválidos", () => {
    expect(eventSchema.safeParse(input).success).toBe(true)
    expect(eventSchema.parse({ ...input, format: "in_person" }).place_id).toBeNull()
    for (const bad of [
      { max_participants: 2 }, { date: "2027-02-30" }, { format: "in_person", place_id: "x" }, { time: "23:30" },
    ]) {
      expect(eventSchema.safeParse({ ...input, ...bad }).success).toBe(false)
    }
  })

  it("a API pública recusa campos privados e links", () => {
    const group_id = "11111111-1111-4111-8111-111111111111"
    expect(publicEventCreateSchema.parse({ ...input, group_id })).toMatchObject({ repeat_weeks: 1 })
    for (const bad of [{ address: "Rua A" }, { neighborhood: "Aldeota" }, { meeting_url: "https://x.com" }, { description: "veja www.x.com" }]) {
      expect(publicEventCreateSchema.safeParse({ ...input, group_id, ...bad }).success).toBe(false)
    }
    expect(publicGroupUpdateSchema.safeParse({ whatsapp_invite_url: "https://chat.whatsapp.com/x" }).success).toBe(false)
    expect(publicGroupUpdateSchema.safeParse({ responsible_id: group_id }).success).toBe(false)
    expect(publicCancelSchema.safeParse({ reason: "entre em http://x.com" }).success).toBe(false)
  })

  it("a edição parcial devolve só o que foi enviado", () => {
    expect(publicEventUpdateSchema.parse({ title: "Novo tema" })).toEqual({ title: "Novo tema" })
    expect(publicGroupUpdateSchema.parse({ status: "closed" })).toEqual({ status: "closed" })
  })
})

it("a resposta pública não leva dados privados, mesmo que cheguem na consulta", () => {
  const row = {
    ...event, id: "e", groupId: "g", groupName: "G", groupSlug: "g", title: "T", description: null,
    format: "in_person" as const, place, status: getEventStatus(event, at(48)),
    meetingUrl: "SEGREDO", checkins: [{ name: "SEGREDO", email: "SEGREDO" }],
  }
  expect(JSON.stringify(toApiEvent(row))).not.toContain("SEGREDO")
  expect(toApiEvent(row).place).toMatchObject({ meeting_point: "praça de alimentação", address: "Rua A, 100" })
})

it("a mensagem do WhatsApp leva situação, prazo e link", () => {
  const message = buildEventMessage({
    ...event, title: "Viagens", place: null,
    status: { label: "À confirmar", detail: "faltam 2 check-ins" }, url: "https://site/grupos/eventos/1",
  })
  expect(message).toContain("À confirmar, faltam 2 check-ins")
  expect(message).toContain("https://site/grupos/eventos/1")
})

describe("local", () => {
  it("junta lugar, ponto de encontro e endereço", () => {
    expect(formatPlace(place)).toBe("Shopping Central, praça de alimentação. Rua A, 100, Aldeota, Fortaleza, CE")
  })

  it("usa o link do mapa ou busca o endereço", () => {
    expect(getMapUrl({ ...place, mapUrl: "https://maps.app.goo.gl/x" })).toBe("https://maps.app.goo.gl/x")
    expect(decodeURIComponent(getMapUrl(place))).toContain("Shopping Central, Rua A, 100, Aldeota, Fortaleza, CE")
  })

  it("exige endereço e só aceita mapa em https", () => {
    const input = { name: "Café", address: "Rua A, 100", neighborhood: "Aldeota", map_url: "", meeting_point: "" }
    expect(placeSchema.parse(input)).toMatchObject({ map_url: null, meeting_point: null })
    expect(placeSchema.safeParse({ ...input, address: "" }).success).toBe(false)
    expect(placeSchema.safeParse({ ...input, map_url: "javascript:alert(1)" }).success).toBe(false)
  })
})
