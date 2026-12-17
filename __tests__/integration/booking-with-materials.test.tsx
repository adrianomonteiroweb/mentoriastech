import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { UnifiedBookingForm } from "@/components/booking/unified-booking-form"
import { TOPIC_CATALOG } from "@/lib/booking/topic-catalog"
import { pdfFile } from "../helpers/fake-db"

const KARLA = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
const ADRIANO = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"
const SLOT_KARLA = "11111111-1111-4111-8111-111111111111"
const SLOT_ADRIANO = "22222222-2222-4222-8222-222222222222"

const slot = (slotId: string, mentorId: string, date: string, startTime: string) => ({
  id: `${slotId}_${date}`,
  slotId,
  dayOfWeek: 5,
  dayName: "Sexta-feira",
  startTime,
  slotType: "free",
  date,
  bookings: [],
  isAvailable: true,
  mentorId,
})

const topics = TOPIC_CATALOG.map((topic) => ({
  id: `id-${topic.slug}`,
  name: topic.name,
  category: "free",
  description: topic.description,
  mentor_id: topic.track === "carreira" ? KARLA : ADRIANO,
  mentor_name: topic.track === "carreira" ? "Karla Castro" : "Adriano Monteiro",
}))

let materialsResponse: Response

beforeEach(() => {
  materialsResponse = Response.json({ success: true, skippedLinks: [] }, { status: 201 })
  global.fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.includes("/api/booking/materials")) return materialsResponse
    if (url.includes("/api/booking")) return Response.json({ success: true, materialsToken: "token-123" })
    if (url.includes("/api/schedule"))
      return Response.json({
        schedule: [
          slot(SLOT_KARLA, KARLA, "2026-04-10", "20:00"),
          slot(SLOT_ADRIANO, ADRIANO, "2026-04-10", "09:00"),
        ],
      })
    if (url.includes("/api/topics")) return Response.json({ topics })
    if (url.includes("/api/auth/me")) return Response.json({ user: null })
    return Response.json({ data: [] })
  }) as typeof fetch
})

function callTo(path: string) {
  const call = vi.mocked(global.fetch).mock.calls.find(([url]) => url === path)
  return call?.[1] as RequestInit | undefined
}

type User = ReturnType<typeof userEvent.setup>
const next = (user: User) => user.click(screen.getByRole("button", { name: /Próximo/ }))

/** Da escolha do momento até a tela de sucesso. */
async function finishRequest(user: User, time: RegExp) {
  await user.click(
    await screen.findByRole("radio", { name: "Buscando oportunidade ou em processo seletivo" }),
  )
  await user.type(screen.getByLabelText(/Em uma frase/), "Treinar para entrevistas")
  await next(user)

  await user.click(await screen.findByRole("radio", { name: time }))
  await next(user)

  await user.type(screen.getByLabelText("Nome e sobrenome"), "Maria Teste")
  await user.type(screen.getByLabelText("E-mail"), "maria@test.com")
  await user.type(screen.getByLabelText("WhatsApp"), "85999990000")
  await user.selectOptions(screen.getByLabelText("Onde conheceu a mentoria?"), "linkedin")
  await next(user)

  await user.click(screen.getByRole("button", { name: /Solicitar mentoria/ }))
  await screen.findByRole("heading", { name: "Solicitação enviada!" })
}

describe("solicitação com envio de materiais", () => {
  it("vai da triagem ao envio de currículo, LinkedIn e GitHub", async () => {
    const user = userEvent.setup()
    render(<UnifiedBookingForm />)
    await waitFor(() => expect(global.fetch).toHaveBeenCalledWith("/api/topics"))

    // 1. Foco: a rota de carreira mostra só os 4 temas da Karla.
    await user.click(screen.getByRole("radio", { name: /Carreira, currículo e entrevistas/ }))
    const topic = await screen.findByRole("radio", { name: /Preparação para Processos Seletivos/ })
    expect(screen.getAllByRole("radio")).toHaveLength(4)
    expect(screen.getAllByText("com Karla")).toHaveLength(4)

    // 2. Tema, com mentora definida por ele. Só o horário dela é oferecido.
    await user.click(topic)
    await finishRequest(user, /20:00/)
    expect(screen.getByText(/Processos Seletivos, 10\/04 às 20:00/)).toBeInTheDocument()

    expect(JSON.parse(String(callTo("/api/booking")!.body))).toMatchObject({
      name: "Maria Teste",
      email: "maria@test.com",
      mentorId: KARLA,
      slotId: SLOT_KARLA,
      topicId: "id-processos-seletivos",
      menteeStage: "buscando",
      menteeGoal: "Treinar para entrevistas",
      originCategory: "linkedin",
    })

    // 3. Materiais
    const submit = screen.getByRole("button", { name: "Enviar materiais" })
    expect(submit).toBeDisabled()
    await user.upload(screen.getByLabelText(/Currículo/), pdfFile())
    await user.type(screen.getByLabelText(/LinkedIn/), "linkedin.com/in/maria")
    await user.type(screen.getByLabelText(/GitHub/), "github.com/maria")
    await user.click(submit)

    expect(await screen.findByText(/Materiais recebidos/)).toBeInTheDocument()
    const request = callTo("/api/booking/materials")!
    expect(request.headers).toMatchObject({ Authorization: "Bearer token-123" })
    const body = request.body as FormData
    expect((body.get("resume") as File).name).toBe("curriculo.pdf")
    expect(body.get("linkedin")).toBe("linkedin.com/in/maria")
    expect(body.get("github")).toBe("github.com/maria")
  }, 20_000)

  it("mostra o erro do envio e mantém o que foi preenchido", async () => {
    materialsResponse = Response.json({ error: "Informe um link do LinkedIn" }, { status: 400 })
    const user = userEvent.setup()
    render(<UnifiedBookingForm topicSlug="desenvolvimento-com-ia" />)
    await finishRequest(user, /09:00/)

    await user.type(screen.getByLabelText(/LinkedIn/), "exemplo.com/maria")
    await user.click(screen.getByRole("button", { name: "Enviar materiais" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Informe um link do LinkedIn")
    expect(screen.getByLabelText(/LinkedIn/)).toHaveValue("exemplo.com/maria")
  }, 20_000)

  it("recusa na tela um currículo que não é PDF", async () => {
    const user = userEvent.setup()
    render(<UnifiedBookingForm topicSlug="desenvolvimento-com-ia" />)
    await finishRequest(user, /09:00/)

    fireEvent.change(screen.getByLabelText(/Currículo/), {
      target: { files: [new File(["x"], "cv.docx", { type: "application/msword" })] },
    })
    expect(await screen.findByRole("alert")).toBeInTheDocument()
    expect(callTo("/api/booking/materials")).toBeUndefined()
  }, 20_000)
})

describe("atalhos da triagem", () => {
  it("quem está travado recebe o SOS já marcado", async () => {
    const user = userEvent.setup()
    render(<UnifiedBookingForm />)
    await user.click(screen.getByRole("button", { name: /Já sei o tema/ }))
    await screen.findAllByRole("radio", { name: /Mentoria gratuita/ })
    await user.click(screen.getByRole("button", { name: /Voltar/ }))

    await user.click(screen.getByRole("radio", { name: /Não sei por onde começar/ }))
    expect(await screen.findByText("Sugestão para você")).toBeInTheDocument()
    expect(screen.getByRole("radio", { checked: true })).toHaveAccessibleName(/SOS/)
    expect(screen.getAllByRole("radio")).toHaveLength(3)

    await user.click(screen.getByRole("button", { name: "Ver todos os temas" }))
    expect(screen.getAllByRole("radio")).toHaveLength(8)
    expect(screen.getByRole("radio", { checked: true })).toHaveAccessibleName(/SOS/)
  })

  it("?tema= abre direto na pergunta do momento", async () => {
    render(<UnifiedBookingForm topicSlug="ingles-tech" />)
    expect(await screen.findByText("Em qual momento você está hoje?")).toBeInTheDocument()
    expect(screen.getByText("Passo 3 de 6")).toBeInTheDocument()
  })

  it("?tema= desconhecido mostra todos os temas", async () => {
    render(<UnifiedBookingForm topicSlug="nao-existe" />)
    expect(await screen.findAllByRole("radio", { name: /Mentoria gratuita/ })).toHaveLength(8)
  })
})
