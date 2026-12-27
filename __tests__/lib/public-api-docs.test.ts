import { existsSync } from "fs"
import { describe, expect, it, vi } from "vitest"

vi.mock("@/lib/db", () => ({ db: {}, communityGroups: {} }))
vi.mock("@/lib/audit", () => ({ logAuditEvent: vi.fn() }))
vi.mock("@/lib/groups/events", () => ({ isUuid: () => true }))
vi.mock("@/lib/groups/errors", () => ({ GroupError: class extends Error {}, groupErrorResponse: vi.fn() }))
vi.mock("@/lib/utils/public-post", () => ({
  PublicPostError: class extends Error {},
  getPublicPostDailyLimit: () => 500,
}))

import { getEventStatus } from "@/lib/groups/event-status"
import { toApiEvent, toApiGroup } from "@/lib/groups/public-api"
import { API_EXAMPLES, buildPublicApiDocs } from "@/lib/groups/public-api-docs"
import {
  publicCancelSchema, publicEventCreateSchema, publicEventUpdateSchema, publicGroupCreateSchema, publicGroupUpdateSchema,
} from "@/lib/groups/schemas"

const docs = buildPublicApiDocs()
const { schemas } = docs.components
const keys = (value: object) => Object.keys(value).sort()

describe("spec da API pública", () => {
  it.each([
    ["GroupCreate", publicGroupCreateSchema, API_EXAMPLES.createGroup],
    ["GroupUpdate", publicGroupUpdateSchema, API_EXAMPLES.updateGroup],
    ["EventCreate", publicEventCreateSchema, API_EXAMPLES.createEvent],
    ["EventUpdate", publicEventUpdateSchema, API_EXAMPLES.updateEvent],
    ["EventCancel", publicCancelSchema, API_EXAMPLES.cancelEvent],
  ] as const)("%s tem os mesmos campos do validador, e o exemplo é aceito", (name, schema, example) => {
    const { shape } = schema.innerType()
    const documented = schemas[name] as { properties: object; required?: string[] }
    expect(keys(documented.properties)).toEqual(keys(shape))
    const required = Object.entries(shape).filter(([, field]) => !field.isOptional()).map(([key]) => key)
    expect([...(documented.required ?? [])].sort()).toEqual(required.sort())
    expect(schema.safeParse(example).success).toBe(true)
  })

  it("as respostas têm os mesmos campos da API", () => {
    const now = new Date()
    const place = { id: "p", name: "N", meetingPoint: null, address: "A", neighborhood: "B", mapUrl: null }
    const base = {
      format: "in_person" as const, startsAt: now, durationMinutes: 60, minParticipants: 3, maxParticipants: 5,
      checkinOpensAt: now, checkinClosesAt: now, checkinCount: 0,
    }
    const status = getEventStatus({ ...base, placeId: "p", cancelledAt: null, cancelReason: null, finalizedAt: null })
    const event = toApiEvent({
      ...base, id: "e", groupId: "g", groupName: "G", groupSlug: "g", title: "T", description: null, place, status,
    })
    expect(keys(schemas.Event.properties)).toEqual(keys(event))
    expect(keys(schemas.Place.properties)).toEqual(keys(event.place!))
    const group = toApiGroup({ availability: {} } as Parameters<typeof toApiGroup>[0])
    expect(keys(schemas.Group.properties)).toEqual(keys(group))
  })

  it("toda rota existe e toda referência resolve", () => {
    for (const path of Object.keys(docs.paths)) {
      const folder = path.replace("{id}", "[id]").replace(/check-in\/(open|close)/, "check-in/[action]")
      expect(existsSync(`app/api/public${folder}/route.ts`), path).toBe(true)
    }
    for (const [, name] of JSON.stringify(docs).matchAll(/#\/components\/schemas\/(\w+)/g)) {
      expect(schemas).toHaveProperty(name)
    }
  })
})
