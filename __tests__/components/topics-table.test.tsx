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
})
