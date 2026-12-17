import { describe, it, expect, vi, beforeEach, afterEach } from "vitest"
import { render, screen, fireEvent, act } from "@testing-library/react"
import { MentorStep } from "@/components/booking/steps/mentor-step"

const options = [
  { mentorId: "A", topicId: "a1", mentorName: "Ana Souza", avatarUrl: null },
  { mentorId: "B", topicId: "b1", mentorName: "Bruno Lima", avatarUrl: null },
]

describe("MentorStep", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  function renderStep(overrides: Partial<React.ComponentProps<typeof MentorStep>> = {}) {
    const props = {
      topicName: "Carreira em programação",
      options,
      selectedMentorId: "",
      onSelect: vi.fn(),
      onNext: vi.fn(),
      onBack: vi.fn(),
      ...overrides,
    }
    render(<MentorStep {...props} />)
    return props
  }

  it("renders one option per mentor with initials fallback", () => {
    renderStep()
    expect(screen.getByRole("radio", { name: "Ana Souza" })).toBeInTheDocument()
    expect(screen.getByRole("radio", { name: "Bruno Lima" })).toBeInTheDocument()
    expect(screen.getByText("AS")).toBeInTheDocument()
    expect(screen.getByText("BL")).toBeInTheDocument()
    expect(screen.getByText("Carreira em programação")).toBeInTheDocument()
  })

  it("selects a mentor and advances", () => {
    const props = renderStep()
    // detail: 1 = clique de ponteiro; pelo teclado (detail 0) não avança sozinho.
    fireEvent.click(screen.getByRole("radio", { name: "Bruno Lima" }), { detail: 1 })
    expect(props.onSelect).toHaveBeenCalledWith("B", "Bruno Lima")
    act(() => {
      vi.runAllTimers()
    })
    expect(props.onNext).toHaveBeenCalled()
  })

  it("does not advance when the choice comes from the keyboard", () => {
    const props = renderStep()
    fireEvent.keyDown(screen.getByRole("radio", { name: "Ana Souza" }), { key: "ArrowDown" })
    expect(props.onSelect).toHaveBeenCalledWith("B", "Bruno Lima")
    act(() => {
      vi.runAllTimers()
    })
    expect(props.onNext).not.toHaveBeenCalled()
  })

  it("marks the selected mentor and enables Próximo", () => {
    renderStep({ selectedMentorId: "A" })
    expect(screen.getByRole("radio", { name: "Ana Souza" })).toHaveAttribute("aria-checked", "true")
    expect(screen.getByRole("radio", { name: "Bruno Lima" })).toHaveAttribute("aria-checked", "false")
    expect(screen.getByRole("button", { name: /Próximo/ })).toBeEnabled()
  })

  it("disables Próximo without a selection and goes back", () => {
    const props = renderStep()
    expect(screen.getByRole("button", { name: /Próximo/ })).toBeDisabled()
    fireEvent.click(screen.getByRole("button", { name: /Voltar/ }))
    expect(props.onBack).toHaveBeenCalled()
  })
})
