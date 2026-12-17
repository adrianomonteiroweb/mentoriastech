import { describe, it, expect, vi, beforeEach } from "vitest"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"

const MENTOR_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const MENTOR_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"

const slot = (
  id: string,
  mentorId: string,
  dayName: string,
  date: string,
  startTime: string,
  slotType: "free" | "paid" = "free",
) => ({
  id: `${id}_${date}`,
  slotId: id,
  dayOfWeek: 5,
  dayName,
  startTime,
  slotType,
  date,
  bookings: [],
  isAvailable: true,
  mentorId,
})

const SLOT_A = "11111111-1111-4111-8111-111111111111"
const SLOT_B = "22222222-2222-4222-8222-222222222222"
const SLOT_PAID_B = "55555555-5555-4555-8555-555555555555"

const mockSlots = [
  slot(SLOT_A, MENTOR_A, "Sexta-feira", "2026-04-10", "20:00"),
  slot(SLOT_B, MENTOR_B, "Sábado", "2026-04-11", "09:00"),
  slot(SLOT_PAID_B, MENTOR_B, "Segunda-feira", "2026-04-13", "14:00", "paid"),
]

const TOPIC_A_CARREIRA = "33333333-3333-4333-8333-333333333333"
const TOPIC_B_CARREIRA = "44444444-4444-4444-8444-444444444444"
const TOPIC_A_WEB = "66666666-6666-4666-8666-666666666666"

const mockTopics = [
  { id: TOPIC_A_CARREIRA, name: "Carreira em programação", category: "free", description: null, mentor_id: MENTOR_A, mentor_name: "Ana Souza", mentor_avatar_url: null },
  { id: TOPIC_B_CARREIRA, name: "Carreira em Programacao", category: "free", description: null, mentor_id: MENTOR_B, mentor_name: "Bruno Lima", mentor_avatar_url: null },
  { id: TOPIC_A_WEB, name: "Desenvolvimento Web", category: "free", description: null, mentor_id: MENTOR_A, mentor_name: "Ana Souza", mentor_avatar_url: null },
]

const mockPaid = [
  {
    id: "pm-1",
    title: "Mentoria intensiva",
    description: "Descrição",
    image_url: null,
    image_alt: null,
    amount_cents: 15000,
    currency: "BRL",
    mentor_id: MENTOR_B,
    sort_order: 0,
    is_active: true,
  },
]

let bookingResponse: { status: number; body: unknown } = { status: 200, body: { success: true } }
let topicsOk = true

function mockFetch() {
  global.fetch = vi.fn((url: string | URL | Request) => {
    const urlStr = typeof url === "string" ? url : url instanceof URL ? url.toString() : url.url
    const json = (body: unknown, status = 200) =>
      Promise.resolve(new Response(JSON.stringify(body), { status }))
    if (urlStr.includes("/api/schedule")) return json({ schedule: mockSlots })
    if (urlStr.includes("/api/topics"))
      return topicsOk ? json({ topics: mockTopics }) : json({ error: "x" }, 500)
    if (urlStr.includes("/track")) return json({ ok: true })
    if (urlStr.includes("/api/paid-mentorships")) return json({ data: mockPaid })
    if (urlStr.includes("/api/auth/me")) return json({ user: null })
    if (urlStr.includes("/api/booking"))
      return json(bookingResponse.body, bookingResponse.status)
    return Promise.reject(new Error("Unknown URL: " + urlStr))
  }) as typeof fetch
}

import { UnifiedBookingForm } from "@/components/booking/unified-booking-form"

async function clickNext(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /Próximo/ }))
}

/** Pula a triagem e abre a lista completa de temas. */
async function openAllTopics(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /Já sei o tema/ }))
}

async function answerStage(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole("radio", { name: "Em transição ou estudando" }))
  await clickNext(user)
}

async function fillReturningContact(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("radio", { name: "Já fui mentorado" }))
  await user.type(document.getElementById("booking-email") as HTMLInputElement, "maria@test.com")
  await clickNext(user)
}

function bookingBody() {
  const call = vi
    .mocked(global.fetch)
    .mock.calls.find(([url]) => String(url).includes("/api/booking"))
  return JSON.parse(String((call?.[1] as RequestInit).body))
}

describe("UnifiedBookingForm — mentor selection", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    bookingResponse = { status: 200, body: { success: true } }
    topicsOk = true
    mockFetch()
  })

  it("shows one item per topic name even with several mentors", async () => {
    const user = userEvent.setup()
    render(<UnifiedBookingForm />)
    await openAllTopics(user)

    await waitFor(() => {
      expect(screen.getByRole("radio", { name: /Carreira em programação/ })).toBeInTheDocument()
    })
    expect(screen.getAllByRole("radio", { name: /Carreira em/i })).toHaveLength(1)
    expect(screen.getByText("2 mentores")).toBeInTheDocument()
    expect(screen.getByText("Passo 2 de 6")).toBeInTheDocument()
  })

  it("adds the mentor step when the topic has more than one mentor", async () => {
    const user = userEvent.setup()
    render(<UnifiedBookingForm />)
    await openAllTopics(user)

    await user.click(await screen.findByRole("radio", { name: /Carreira em programação/ }))

    expect(await screen.findByText("Passo 3 de 7")).toBeInTheDocument()
    expect(screen.getByRole("radio", { name: "Ana Souza" })).toBeInTheDocument()
    expect(screen.getByRole("radio", { name: "Bruno Lima" })).toBeInTheDocument()
  })

  it("shows only the chosen mentor's slots and submits mentorId + that mentor's topicId", async () => {
    const user = userEvent.setup()
    render(<UnifiedBookingForm />)
    await openAllTopics(user)

    await user.click(await screen.findByRole("radio", { name: /Carreira em programação/ }))
    await user.click(await screen.findByRole("radio", { name: "Bruno Lima" }))

    await answerStage(user)

    expect(await screen.findByText("Passo 5 de 7")).toBeInTheDocument()
    expect(screen.getByText("Sábado")).toBeInTheDocument()
    expect(screen.queryByText("Sexta")).not.toBeInTheDocument()

    await user.click(screen.getByRole("radio", { name: /Sábado/ }))
    await clickNext(user)
    await fillReturningContact(user)

    expect(screen.getByText("Passo 7 de 7")).toBeInTheDocument()
    expect(screen.getByText("Bruno Lima")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: /Solicitar mentoria/ }))

    await waitFor(() => {
      expect(bookingBody()).toEqual(
        expect.objectContaining({
          mentorId: MENTOR_B,
          topicId: TOPIC_B_CARREIRA,
          slotId: SLOT_B,
          sessionDate: "2026-04-11",
          time: "09:00",
          topic: "Carreira em programação",
          day: "Sábado",
          menteeStage: "transicao",
        }),
      )
    })
  })

  it("skips the mentor step when the topic has a single mentor", async () => {
    const user = userEvent.setup()
    render(<UnifiedBookingForm />)
    await openAllTopics(user)

    await user.click(await screen.findByRole("radio", { name: /Desenvolvimento Web/ }))

    expect(await screen.findByText("Passo 3 de 6")).toBeInTheDocument()
    await answerStage(user)
    expect(screen.queryByRole("radio", { name: "Ana Souza" })).not.toBeInTheDocument()
    expect(screen.getByText("Sexta")).toBeInTheDocument()
    expect(screen.queryByText("Sábado")).not.toBeInTheDocument()

    await user.click(screen.getByRole("radio", { name: /Sexta/ }))
    await clickNext(user)
    await fillReturningContact(user)
    await user.click(screen.getByRole("button", { name: /Solicitar mentoria/ }))

    await waitFor(() => {
      expect(bookingBody()).toEqual(
        expect.objectContaining({
          mentorId: MENTOR_A,
          topicId: TOPIC_A_WEB,
          slotId: SLOT_A,
        }),
      )
    })
    expect(await screen.findByText("Solicitação enviada!")).toBeInTheDocument()
  })

  it("shows the API error on the review step", async () => {
    bookingResponse = { status: 400, body: { error: "Horario nao pertence ao mentor escolhido" } }
    const user = userEvent.setup()
    render(<UnifiedBookingForm />)
    await openAllTopics(user)

    await user.click(await screen.findByRole("radio", { name: /Desenvolvimento Web/ }))
    await answerStage(user)
    await user.click(await screen.findByRole("radio", { name: /Sexta/ }))
    await clickNext(user)
    await fillReturningContact(user)
    await user.click(screen.getByRole("button", { name: /Solicitar mentoria/ }))

    expect(await screen.findByText("Horario nao pertence ao mentor escolhido")).toBeInTheDocument()
  })

  it("pre-filters topics with mentorFilterId (?mentor=)", async () => {
    const user = userEvent.setup()
    render(<UnifiedBookingForm mentorFilterId={MENTOR_B} />)

    await waitFor(() => {
      expect(screen.getByRole("radio", { name: /Carreira em Programacao/ })).toBeInTheDocument()
    })
    expect(screen.queryByRole("radio", { name: /Desenvolvimento Web/ })).not.toBeInTheDocument()
    expect(screen.getByRole("radio", { name: /Mentoria intensiva/ })).toBeInTheDocument()

    // Com o filtro, o tema tem um único mentor: sem etapa de mentor
    await user.click(screen.getByRole("radio", { name: /Carreira em Programacao/ }))
    expect(await screen.findByText("Passo 3 de 6")).toBeInTheDocument()

    // Limpar o filtro volta a mostrar todos os temas
    await user.click(screen.getByRole("button", { name: /Voltar/ }))
    await user.click(screen.getByRole("button", { name: "Ver todos os mentores" }))
    expect(screen.getByRole("radio", { name: /Desenvolvimento Web/ })).toBeInTheDocument()
  })
})

describe("UnifiedBookingForm — paid flow", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    topicsOk = true
    mockFetch()
  })

  it("uses the paid mentorship's mentor for slots without a mentor step", async () => {
    const user = userEvent.setup()
    render(<UnifiedBookingForm />)
    await openAllTopics(user)

    await user.click(await screen.findByRole("radio", { name: /Mentoria intensiva/ }))

    expect(await screen.findByText("Passo 3 de 5")).toBeInTheDocument()
    expect(screen.getByText("Data e horário")).toBeInTheDocument()
    expect(screen.getByText("Segunda")).toBeInTheDocument()
    expect(screen.queryByText("Sexta")).not.toBeInTheDocument()
  })
})

describe("UnifiedBookingForm — fallback data", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    topicsOk = false
    mockFetch()
  })

  it("uses fallback topics when the topics API fails", async () => {
    const user = userEvent.setup()
    render(<UnifiedBookingForm />)
    await openAllTopics(user)

    const list = await screen.findByRole("radiogroup", { name: /Temas de mentoria/ })
    expect(within(list).getByRole("radio", { name: /Transição de Carreira/ })).toBeInTheDocument()
    expect(within(list).getAllByRole("radio", { name: /gratuita/ })).toHaveLength(8)
  })
})
