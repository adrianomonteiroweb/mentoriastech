import { render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { BookingPreparation } from "@/components/dashboard/admin/booking-preparation"
import { BookingMaterials } from "@/components/minhas-mentorias/session-detail/booking-materials"
import type { MenteeBookingItem } from "@/lib/db/mentee-bookings"
import type { BookingWithRelations } from "@/lib/types/database"

describe("Preparação (visão do mentor)", () => {
  beforeEach(() => {
    global.fetch = vi.fn(async () =>
      Response.json({
        data: [
          {
            id: "current",
            resume_id: "r1",
            label: "Antigo",
            is_default: true,
            created_at: null,
            download_url: "/api/admin/mentees/maria/resume",
          },
          {
            id: "r2",
            resume_id: "r2",
            label: "CV vaga",
            is_default: false,
            created_at: null,
            download_url: "/api/admin/mentees/maria/resume?resumeId=r2",
          },
        ],
        linkedin_pdf_url: "/api/admin/mentees/maria/linkedin-pdf",
      }),
    ) as typeof fetch
  })

  const booking = {
    id: "b1",
    mentee_id: "maria",
    mentee_stage: "buscando",
    mentee_goal: "Treinar entrevista",
    linkedin_url: "https://www.linkedin.com/in/maria",
    github_url: null,
    portfolio_url: null,
    resume_id: "r2",
    profiles: {
      linkedin_url: "https://www.linkedin.com/in/antigo",
      github_url: "https://github.com/maria",
      resume_url: "x",
    },
  } as unknown as BookingWithRelations

  it("mostra as respostas do tema com o rótulo e só abre links http", () => {
    render(
      <BookingPreparation
        booking={
          {
            ...booking,
            topic_context: { nivel: "Básico", site: "javascript:alert(1)", cv: "https://blob.test/a.pdf" },
            mentoring_topics: {
              extras: [
                { id: "nivel", label: "Nível", type: "text" },
                { id: "site", label: "Site", type: "link" },
                { id: "cv", label: "Redação", type: "file" },
              ],
            },
          } as unknown as BookingWithRelations
        }
      />,
    )

    expect(screen.getByText("Nível")).toBeInTheDocument()
    expect(screen.getByText("Básico")).toBeInTheDocument()
    expect(screen.getByText("javascript:alert(1)").tagName).toBe("P")
    expect(screen.getByRole("link", { name: "Abrir arquivo" })).toHaveAttribute(
      "href",
      "https://blob.test/a.pdf",
    )
  })

  it("mostra triagem, links e currículos, com os da mentoria na frente", async () => {
    render(<BookingPreparation booking={booking} />)

    expect(screen.getByText("Buscando oportunidade ou em processo seletivo")).toBeInTheDocument()
    expect(screen.getByText("Treinar entrevista")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "LinkedIn" })).toHaveAttribute(
      "href",
      "https://www.linkedin.com/in/maria",
    )
    // Sem link na mentoria, vale o do perfil.
    expect(screen.getByRole("link", { name: "GitHub" })).toHaveAttribute(
      "href",
      "https://github.com/maria",
    )

    expect(await screen.findByText("CV vaga")).toBeInTheDocument()
    expect(screen.getByText("Antigo")).toBeInTheDocument()
    expect(screen.getAllByText("Desta mentoria")).toHaveLength(1)
    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"))
    expect(hrefs).toContain("/api/admin/mentees/maria/resume?resumeId=r2")
    expect(hrefs).toContain("/api/admin/mentees/maria/linkedin-pdf")
    expect(hrefs.indexOf("/api/admin/mentees/maria/resume?resumeId=r2")).toBeLessThan(
      hrefs.indexOf("/api/admin/mentees/maria/resume"),
    )
  })

  it("mantém o currículo da mentoria acessível se a lista falhar", async () => {
    global.fetch = vi.fn(async () => new Response(null, { status: 500 })) as typeof fetch
    render(<BookingPreparation booking={booking} />)
    await waitFor(() => expect(global.fetch).toHaveBeenCalled())
    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href"))
    expect(hrefs).toContain("/api/admin/mentees/maria/resume?resumeId=r2")
  })
})

describe("O que você enviou (visão do mentorado)", () => {
  it("mostra respostas, links e download do currículo", () => {
    render(
      <BookingMaterials
        booking={
          {
            menteeStage: "transicao",
            menteeGoal: "Escolher um caminho",
            linkedinUrl: "https://www.linkedin.com/in/maria",
            githubUrl: "https://github.com/maria",
            portfolioUrl: null,
            resumeId: "r2",
          } as MenteeBookingItem
        }
      />,
    )
    expect(screen.getByText("Em transição ou estudando")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Currículo" })).toHaveAttribute(
      "href",
      "/api/minhas-mentorias/resume/download?id=r2",
    )
    expect(screen.getByRole("link", { name: "GitHub" })).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Portfólio" })).not.toBeInTheDocument()
  })

  it("não aparece quando nada foi enviado", () => {
    const { container } = render(<BookingMaterials booking={{} as MenteeBookingItem} />)
    expect(container).toBeEmptyDOMElement()
  })
})
