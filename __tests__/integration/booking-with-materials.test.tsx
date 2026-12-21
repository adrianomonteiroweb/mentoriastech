import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { UnifiedBookingForm } from "@/components/booking/unified-booking-form"
import { TOPIC_CATALOG } from "@/lib/booking/topic-catalog"
import { EMPTY_MATERIALS, loadLocalBookingDraft } from "@/lib/offline/booking-draft-store"
import { initialBookingState } from "@/lib/types/booking"
import { pdfFile } from "../helpers/fake-db"

vi.mock("@/lib/offline/booking-draft-store", async (original) => ({
  ...(await original<object>()),
  loadLocalBookingDraft: vi.fn(),
  saveLocalBookingDraft: vi.fn(),
  clearLocalBookingDraft: vi.fn(),
}))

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

const details = {
  holdUntil: "2099-04-10T20:00:00.000Z",
  materials: { resumeId: null, resumeName: "", linkedin: "", github: "", portfolio: "" },
  savedResumes: [],
}

let materialsResponse: () => Response

beforeEach(() => {
  vi.mocked(loadLocalBookingDraft).mockResolvedValue(null)
  materialsResponse = () => Response.json({ missing: [], ...details })
  global.fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url === "/api/booking/draft/materials") return materialsResponse()
    if (url === "/api/booking/draft") return Response.json({ token: "token-123", ...details })
    if (url === "/api/booking") return Response.json({ success: true })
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

/** Da escolha do momento até a etapa de materiais. */
async function reachMaterials(user: User, time: RegExp) {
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
  await screen.findByRole("heading", { name: "Seu currículo e LinkedIn" })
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
    await reachMaterials(user, /20:00/)

    expect(JSON.parse(String(callTo("/api/booking/draft")!.body))).toMatchObject({
      name: "Maria Teste",
      email: "maria@test.com",
      mentorId: KARLA,
      slotId: SLOT_KARLA,
      topicId: "id-processos-seletivos",
      menteeStage: "buscando",
      menteeGoal: "Treinar para entrevistas",
      originCategory: "linkedin",
    })

    // 3. Materiais: sem currículo e LinkedIn não avança.
    expect(screen.getByRole("button", { name: /Próximo/ })).toBeDisabled()
    await user.upload(screen.getByLabelText(/Currículo/), pdfFile())
    expect(screen.getByRole("button", { name: /Próximo/ })).toBeDisabled()
    await user.type(screen.getByLabelText("LinkedIn"), "linkedin.com/in/maria")
    await user.click(screen.getByRole("button", { name: /Adicionar GitHub/ }))
    await user.type(screen.getByLabelText(/GitHub/), "github.com/maria")
    await next(user)

    // 4. Só o botão final envia ao mentor.
    const submit = await screen.findByRole("button", { name: /Solicitar mentoria/ })
    expect(callTo("/api/booking")).toBeUndefined()
    await user.click(submit)
    expect(await screen.findByRole("heading", { name: "Solicitação enviada!" })).toBeInTheDocument()
    expect(screen.getByText(/Processos Seletivos, 10\/04 às 20:00/)).toBeInTheDocument()

    const request = callTo("/api/booking/draft/materials")!
    expect(request.headers).toMatchObject({ Authorization: "Bearer token-123" })
    const body = request.body as FormData
    expect((body.get("resume") as File).name).toBe("curriculo.pdf")
    expect(body.get("linkedin")).toBe("linkedin.com/in/maria")
    expect(body.get("github")).toBe("github.com/maria")
    expect(callTo("/api/booking")!.headers).toMatchObject({ Authorization: "Bearer token-123" })
  }, 30_000)

  it("mostra o erro dos materiais e mantém o que foi preenchido", async () => {
    materialsResponse = () =>
      Response.json({ error: "Informe um link do LinkedIn" }, { status: 400 })
    const user = userEvent.setup()
    render(<UnifiedBookingForm topicSlug="desenvolvimento-com-ia" />)
    await reachMaterials(user, /09:00/)

    await user.upload(screen.getByLabelText(/Currículo/), pdfFile())
    await user.type(screen.getByLabelText("LinkedIn"), "exemplo.com/maria")
    await next(user)

    expect(await screen.findByText("Informe um link do LinkedIn")).toBeInTheDocument()
    expect(screen.getByLabelText("LinkedIn")).toHaveValue("exemplo.com/maria")
  }, 30_000)

  it("recusa na tela um currículo que não é PDF", async () => {
    const user = userEvent.setup()
    render(<UnifiedBookingForm topicSlug="desenvolvimento-com-ia" />)
    await reachMaterials(user, /09:00/)

    fireEvent.change(screen.getByLabelText(/Currículo/), {
      target: { files: [new File(["x"], "cv.docx", { type: "application/msword" })] },
    })
    expect(await screen.findByRole("alert")).toHaveTextContent("PDF")
    expect(callTo("/api/booking/draft/materials")).toBeUndefined()
  }, 30_000)

  it("salvar e terminar depois avisa que o mentor ainda não recebeu", async () => {
    materialsResponse = () => Response.json({ missing: ["currículo", "LinkedIn"], ...details })
    const user = userEvent.setup()
    render(<UnifiedBookingForm topicSlug="desenvolvimento-com-ia" />)
    await reachMaterials(user, /09:00/)
    await user.click(screen.getByRole("button", { name: "Salvar e terminar depois" }))

    expect(await screen.findByRole("heading", { name: "Rascunho salvo" })).toBeInTheDocument()
    expect(screen.getByText(/Falta enviar: currículo e LinkedIn/)).toBeInTheDocument()
    expect(callTo("/api/booking")).toBeUndefined()
  }, 30_000)
})

describe("retomar neste aparelho", () => {
  const saved = (slotId: string) => ({
    state: {
      ...initialBookingState,
      topicId: "id-desenvolvimento-com-ia",
      topicName: TOPIC_CATALOG.find((topic) => topic.slug === "desenvolvimento-com-ia")!.name,
      mentorId: ADRIANO,
      slotId,
      sessionDate: "2026-04-10",
      startTime: "09:00",
      dayName: "Sexta-feira",
      email: "maria@test.com",
    },
    stepKey: "materials" as const,
    materials: { ...EMPTY_MATERIALS, file: pdfFile(), resumeName: "curriculo.pdf" },
    token: "token-salvo",
    holdUntil: null,
    savedAt: Date.now(),
  })

  it("continua na etapa em que parou, com o PDF", async () => {
    vi.mocked(loadLocalBookingDraft).mockResolvedValue(saved(SLOT_ADRIANO))
    const user = userEvent.setup()
    render(<UnifiedBookingForm />)

    expect(await screen.findByText("Continuar de onde parou?")).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Continuar" }))

    expect(await screen.findByText("Passo 6 de 7")).toBeInTheDocument()
    expect(screen.getByText("curriculo.pdf")).toBeInTheDocument()
  })

  it("horário ocupado abre a etapa de data e mantém o resto", async () => {
    vi.mocked(loadLocalBookingDraft).mockResolvedValue(saved("ocupado"))
    const user = userEvent.setup()
    render(<UnifiedBookingForm />)
    await user.click(await screen.findByRole("button", { name: "Continuar" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("não está mais disponível")
    expect(screen.getByText("Passo 4 de 7")).toBeInTheDocument()
  })

  it("começar de novo descarta o rascunho e libera o horário", async () => {
    vi.mocked(loadLocalBookingDraft).mockResolvedValue(saved(SLOT_ADRIANO))
    const user = userEvent.setup()
    render(<UnifiedBookingForm />)
    await user.click(await screen.findByRole("button", { name: "Começar de novo" }))

    expect(await screen.findByText("Passo 1 de 7")).toBeInTheDocument()
    expect(callTo("/api/booking/draft")).toMatchObject({
      method: "DELETE",
      headers: { Authorization: "Bearer token-salvo" },
    })
  })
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
    expect(screen.getByText("Passo 3 de 7")).toBeInTheDocument()
  })

  it("?tema= desconhecido mostra todos os temas", async () => {
    render(<UnifiedBookingForm topicSlug="nao-existe" />)
    expect(await screen.findAllByRole("radio", { name: /Mentoria gratuita/ })).toHaveLength(8)
  })
})
