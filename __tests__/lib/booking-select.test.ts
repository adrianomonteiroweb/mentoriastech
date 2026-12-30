import { expect, it, vi } from "vitest"

vi.mock("@/lib/db", async () => await import("@/lib/db/schema"))

import { bookingSelect } from "@/lib/db/booking-select"
import { toBooking } from "@/lib/db/mappers"

it("as respostas do tema chegam ao painel", () => {
  expect(bookingSelect).toHaveProperty("topicContext")
  const row = { topicContext: { nivel: "Básico" } } as unknown as Parameters<typeof toBooking>[0]
  expect(toBooking(row).topic_context).toEqual({ nivel: "Básico" })
})
