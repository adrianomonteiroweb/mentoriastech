import { describe, it, expect } from "vitest"
import { render, screen } from "@testing-library/react"
import { BookingStepper } from "@/components/booking/booking-stepper"
import { getStepLabels } from "@/lib/types/booking"

describe("BookingStepper", () => {
  it("should render progress and label for the 4-step free flow", () => {
    render(
      <BookingStepper steps={getStepLabels("free")} currentStep={0} direction="forward">
        <div>Step content</div>
      </BookingStepper>,
    )

    expect(screen.getByText("Passo 1 de 4")).toBeInTheDocument()
    expect(screen.getByText("Tema")).toBeInTheDocument()
    expect(screen.getByText("Step content")).toBeInTheDocument()
  })

  it("should render 5 steps when the topic needs a mentor choice", () => {
    render(
      <BookingStepper steps={getStepLabels("free", true)} currentStep={1} direction="forward">
        <div>Mentor content</div>
      </BookingStepper>,
    )

    expect(screen.getByText("Passo 2 de 5")).toBeInTheDocument()
    expect(screen.getByText("Mentor")).toBeInTheDocument()
    expect(screen.getByText("Mentor content")).toBeInTheDocument()
  })

  it("should render the paid flow labels", () => {
    render(
      <BookingStepper steps={getStepLabels("paid")} currentStep={3} direction="forward">
        <div>Payment</div>
      </BookingStepper>,
    )

    expect(screen.getByText("Passo 4 de 4")).toBeInTheDocument()
    expect(screen.getByText("Pagamento")).toBeInTheDocument()
  })

  it("should render numbered step indicators", () => {
    render(
      <BookingStepper steps={getStepLabels("free", true)} currentStep={2} direction="forward">
        <div>Content</div>
      </BookingStepper>,
    )

    // Steps já concluídos viram check; os próximos mostram o número
    expect(screen.getByText("3")).toBeInTheDocument()
    expect(screen.getByText("4")).toBeInTheDocument()
    expect(screen.getByText("5")).toBeInTheDocument()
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
