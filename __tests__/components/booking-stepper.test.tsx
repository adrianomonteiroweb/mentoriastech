import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { BookingStepper } from "@/components/booking/booking-stepper"
import { getStepLabels } from "@/lib/types/booking"

describe("BookingStepper", () => {
  it("should render progress and label for the free flow", () => {
    render(
      <BookingStepper steps={getStepLabels()} currentStep={0} direction="forward">
        <div>Step content</div>
      </BookingStepper>,
    )

    expect(screen.getByText("Passo 1 de 7")).toBeInTheDocument()
    expect(screen.getByText("Foco")).toBeInTheDocument()
    expect(screen.getByText("Step content")).toBeInTheDocument()
  })

  it("should add a step when the topic needs a mentor choice", () => {
    render(
      <BookingStepper steps={getStepLabels({ needsMentor: true })} currentStep={2} direction="forward">
        <div>Mentor content</div>
      </BookingStepper>,
    )

    expect(screen.getByText("Passo 3 de 8")).toBeInTheDocument()
    expect(screen.getByText("Mentor")).toBeInTheDocument()
    expect(screen.getByText("Mentor content")).toBeInTheDocument()
  })

  it("should render the paid flow labels", () => {
    render(
      <BookingStepper steps={getStepLabels({ mentoringType: "paid" })} currentStep={4} direction="forward">
        <div>Payment</div>
      </BookingStepper>,
    )

    expect(screen.getByText("Passo 5 de 5")).toBeInTheDocument()
    expect(screen.getByText("Pagamento")).toBeInTheDocument()
  })

  it("should move focus to the new question when the step changes", () => {
    const { rerender } = render(
      <BookingStepper steps={["A", "B"]} currentStep={0} direction="forward">
        <h3 data-step-heading tabIndex={-1}>Pergunta A</h3>
      </BookingStepper>,
    )
    // Na primeira carga não rouba o foco da página.
    expect(document.body).toHaveFocus()

    rerender(
      <BookingStepper steps={["A", "B"]} currentStep={1} direction="forward">
        <h3 data-step-heading tabIndex={-1}>Pergunta B</h3>
      </BookingStepper>,
    )
    expect(screen.getByText("Pergunta B")).toHaveFocus()
  })

  it("should render children", () => {
    render(
      <BookingStepper steps={["A", "B"]} currentStep={0} direction="forward">
        <p>Custom child content</p>
      </BookingStepper>,
    )

    expect(screen.getByText("Custom child content")).toBeInTheDocument()
  })
})
