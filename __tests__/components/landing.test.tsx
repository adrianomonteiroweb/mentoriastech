import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"
import { FAQ_ITEMS, FaqSection } from "@/components/landing/faq-section"
import { TopicsSection } from "@/components/landing/topics-section"
import type { PublicMentor } from "@/lib/db/public-mentors"

const topic = (id: string, name: string, track: "carreira" | "tecnico" | null, sort_order = 0) => ({
  id,
  name,
  description: null,
  track,
  sort_order,
})
const mentor = (...topics: PublicMentor["topics"]) =>
  ({ id: "m1", name: "Karla", topics, paid: [] }) as unknown as PublicMentor

describe("TopicsSection", () => {
  it("cada tema oferecido abre o wizard já no tema", () => {
    const ia = topic("t-ia", "Desenvolvimento com IA", "tecnico")
    render(
      <TopicsSection
        // Dois mentores atendem o mesmo tema: ele aparece uma vez só.
        mentors={[mentor(ia, topic("t-novo", "Liderança técnica", "carreira")), mentor(ia)]}
      />,
    )
    expect(screen.getByRole("link", { name: /Desenvolvimento com IA/ })).toHaveAttribute(
      "href",
      "/?tema=desenvolvimento-com-ia#booking",
    )
    // Tema criado pelo admin, fora da carga inicial.
    expect(screen.getByRole("link", { name: /Liderança técnica/ })).toHaveAttribute(
      "href",
      "/?tema=t-novo#booking",
    )
    expect(screen.getAllByRole("listitem")).toHaveLength(2)
  })

  it("some quando nenhum mentor tem tema marcado", () => {
    const { container } = render(<TopicsSection mentors={[mentor()]} />)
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
