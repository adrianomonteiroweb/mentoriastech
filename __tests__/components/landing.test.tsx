import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { FAQ_ITEMS, FaqSection } from "@/components/landing/faq-section"
import { TopicsSection } from "@/components/landing/topics-section"
import type { PublicMentor } from "@/lib/db/public-mentors"

const mentor = (...names: string[]) =>
  ({ id: "m1", name: "Karla", topics: names.map((name) => ({ id: name, name })), paid: [] }) as unknown as PublicMentor

describe("TopicsSection", () => {
  it("cada tema oferecido abre o wizard já no tema", () => {
    render(
      <TopicsSection
        mentors={[mentor("Desenvolvimento com IA", "SOS: Sobrecarga e Organização", "Automações RPA")]}
      />,
    )
    expect(screen.getByRole("link", { name: /Desenvolvimento com IA/ })).toHaveAttribute(
      "href",
      "/?tema=desenvolvimento-com-ia#booking",
    )
    expect(screen.getAllByRole("listitem")).toHaveLength(2)
  })

  it("some quando nenhum tema do catálogo está ativo", () => {
    const { container } = render(<TopicsSection mentors={[mentor("Automações RPA")]} />)
    expect(container).toBeEmptyDOMElement()
  })
})

describe("FaqSection", () => {
  it("abre e fecha as respostas", async () => {
    const user = userEvent.setup()
    render(<FaqSection />)
    const question = screen.getByRole("button", { name: FAQ_ITEMS[0].question })
    expect(question).toHaveAttribute("aria-expanded", "false")

    await user.click(question)
    expect(question).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByText(FAQ_ITEMS[0].answer)).toBeInTheDocument()
  })

  it("publica as perguntas como dados estruturados", () => {
    const { container } = render(<FaqSection />)
    const data = JSON.parse(container.querySelector("script")!.innerHTML)
    expect(data["@type"]).toBe("FAQPage")
    expect(data.mainEntity).toHaveLength(4)
  })
})
