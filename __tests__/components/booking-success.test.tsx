import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { BookingSuccess } from "@/components/booking/booking-success"

describe("BookingSuccess", () => {
  it("should render success heading", () => {
    render(<BookingSuccess onReset={vi.fn()} />)

    expect(screen.getByText("Solicitação enviada!")).toBeInTheDocument()
  })

  it("should show free booking message with WhatsApp mention", () => {
    render(<BookingSuccess onReset={vi.fn()} />)

    expect(screen.getByText(/WhatsApp/)).toBeInTheDocument()
    expect(screen.getByText(/confirmar o agendamento/)).toBeInTheDocument()
  })

  it("should show the booking summary and take focus", () => {
    render(<BookingSuccess summary="Desenvolvimento com IA, 10/04 às 20:00" onReset={vi.fn()} />)

    expect(screen.getByText("Desenvolvimento com IA, 10/04 às 20:00")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Solicitação enviada!" })).toHaveFocus()
  })

  it("should offer the materials form only with a token", () => {
    const { rerender } = render(<BookingSuccess onReset={vi.fn()} />)
    expect(screen.queryByLabelText(/Currículo/)).not.toBeInTheDocument()

    rerender(<BookingSuccess materialsToken="token" onReset={vi.fn()} />)
    expect(screen.getByLabelText(/Currículo/)).toBeInTheDocument()
  })

  it("should render reset button", () => {
    render(<BookingSuccess onReset={vi.fn()} />)

    expect(screen.getByText("Solicitar nova mentoria")).toBeInTheDocument()
  })

  it("should call onReset when clicking reset button", async () => {
    const onReset = vi.fn()
    const user = userEvent.setup()
    render(<BookingSuccess onReset={onReset} />)

    await user.click(screen.getByText("Solicitar nova mentoria"))
    expect(onReset).toHaveBeenCalledOnce()
  })
})
