import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { TopicsTable } from "@/components/dashboard/admin/topics-table"

const topic = {
  id: "web",
  name: "Desenvolvimento Web",
  description: null,
  track: "tecnico",
  is_active: true,
  mentor_ids: ["adriano"],
}
const adriano = { id: "adriano", name: "Adriano" }
const karla = { id: "karla", name: "Karla" }

let catalog: unknown
let saveStatus: number

// O switch do Radix mede o próprio tamanho; o jsdom não tem ResizeObserver.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
)

beforeEach(() => {
  saveStatus = 200
  global.fetch = vi.fn(async (_url, init?: RequestInit) =>
    init?.method ? Response.json({ error: "Falhou" }, { status: saveStatus }) : Response.json(catalog),
  ) as typeof fetch
})

const lastSave = () => {
  const call = vi.mocked(global.fetch).mock.calls.filter(([, init]) => init?.method).at(-1)!
  return { url: call[0], method: call[1]!.method, body: JSON.parse(String(call[1]!.body)) }
}

describe("TopicsTable", () => {
  it("o mentor só liga ou desliga os temas", async () => {
    catalog = { can_manage: false, mentors: [karla], data: [{ ...topic, mentor_ids: [] }] }
    const user = userEvent.setup()
    render(<TopicsTable />)

    const toggle = await screen.findByRole("switch", { name: "Atender Desenvolvimento Web" })
    expect(toggle).not.toBeChecked()
    expect(screen.queryByRole("button", { name: /Novo tema|Editar|Remover/ })).not.toBeInTheDocument()

    await user.click(toggle)
    expect(toggle).toBeChecked()
    expect(lastSave()).toEqual({
      url: "/api/admin/topics/web/selection",
      method: "PUT",
      body: { selected: true, mentor_id: "karla" },
    })
  })

  it("o admin marca quem atende cada tema", async () => {
    catalog = { can_manage: true, mentors: [adriano, karla], data: [topic] }
    const user = userEvent.setup()
    render(<TopicsTable />)

    const group = await screen.findByRole("group", { name: "Mentores de Desenvolvimento Web" })
    expect(within(group).getByRole("button", { name: "Adriano" })).toHaveAttribute("aria-pressed", "true")
    await user.click(within(group).getByRole("button", { name: "Karla" }))
    expect(within(group).getByRole("button", { name: "Karla" })).toHaveAttribute("aria-pressed", "true")
    expect(lastSave().body).toEqual({ selected: true, mentor_id: "karla" })
    expect(screen.getByRole("button", { name: "Novo tema" })).toBeInTheDocument()
  })

  it("volta ao estado real quando o servidor recusa", async () => {
    catalog = { can_manage: true, mentors: [karla], data: [{ ...topic, mentor_ids: [] }] }
    saveStatus = 500
    const user = userEvent.setup()
    render(<TopicsTable />)

    await user.click(await screen.findByRole("button", { name: "Karla" }))
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Karla" })).toHaveAttribute("aria-pressed", "false"),
    )
  })

  it("o admin desliga materiais e monta as perguntas do tema", async () => {
    const goal = { id: "meta", label: "Meta", type: "text", required: false }
    const level = { id: "nivel", label: "Nível", type: "select", required: true, options: [] }
    catalog = {
      can_manage: true,
      mentors: [adriano],
      data: [{ ...topic, requires_materials: true, extras: [goal, level] }],
    }
    const user = userEvent.setup()
    render(<TopicsTable />)
    await user.click(await screen.findByRole("button", { name: "Editar Desenvolvimento Web" }))

    await user.click(screen.getByRole("switch", { name: /Pedir currículo e links/ }))
    const options = screen.getByRole("textbox", { name: "Opções (uma por linha)" })
    await user.type(options, "Iniciante{Enter}Avançado")
    expect(options).toHaveValue("Iniciante\nAvançado")
    await user.click(
      within(screen.getByRole("group", { name: "Nível" })).getByRole("button", { name: "Subir campo" }),
    )
    await user.click(screen.getByRole("button", { name: "Salvar" }))

    expect(lastSave()).toMatchObject({ url: "/api/admin/topics/web", method: "PUT" })
    expect(lastSave().body).toMatchObject({
      requires_materials: false,
      extras: [{ ...level, options: ["Iniciante", "Avançado"] }, goal],
    })
  })
})
