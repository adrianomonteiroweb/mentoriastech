import { describe, it, expect, vi } from "vitest"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { DateTimeStep } from "@/components/booking/steps/datetime-step"
import type { ScheduleSlot } from "@/lib/types/booking"

const mockFreeSlots: ScheduleSlot[] = [
  { id: "s1", slotId: "11111111-1111-4111-8111-111111111111", dayOfWeek: 5, dayName: "Sexta-feira", startTime: "20:00", slotType: "free", date: "2026-04-10", bookings: [], isAvailable: true },
  { id: "s2", slotId: "22222222-2222-4222-8222-222222222222", dayOfWeek: 6, dayName: "Sábado", startTime: "09:00", slotType: "free", date: "2026-04-11", bookings: [], isAvailable: true },
  { id: "s3", slotId: "33333333-3333-4333-8333-333333333333", dayOfWeek: 6, dayName: "Sábado", startTime: "14:00", slotType: "free", date: "2026-04-11", bookings: [{ id: "b1" }], isAvailable: false },
]

const mockPaidSlots: ScheduleSlot[] = [
  { id: "p1_2026-04-13", slotId: "44444444-4444-4444-8444-444444444444", dayOfWeek: 1, dayName: "Segunda-feira", startTime: "14:00", slotType: "paid", date: "2026-04-13", bookings: [], isAvailable: true },
  { id: "p1_2026-04-15", slotId: "44444444-4444-4444-8444-444444444444", dayOfWeek: 3, dayName: "Quarta-feira", startTime: "14:00", slotType: "paid", date: "2026-04-15", bookings: [], isAvailable: true },
  { id: "p1_2026-04-17", slotId: "44444444-4444-4444-8444-444444444444", dayOfWeek: 5, dayName: "Sexta-feira", startTime: "14:00", slotType: "paid", date: "2026-04-17", bookings: [{ id: "b2" }], isAvailable: false },
]

describe("DateTimeStep — free slots", () => {
  const defaultProps = {
    slots: mockFreeSlots,
    slotsLoading: false,
    selectedSlotId: "",
    onSelectSlot: vi.fn(),
    onNext: vi.fn(),
    onBack: vi.fn(),
  }

  it("should render available free slots only", () => {
    render(<DateTimeStep {...defaultProps} />)

    expect(screen.getByText("Sexta")).toBeInTheDocument()
    expect(screen.getByText("Sábado")).toBeInTheDocument()
    // The unavailable slot at 14:00 should not show
    expect(screen.queryByText("14:00")).not.toBeInTheDocument()
    expect(screen.getByText("20:00")).toBeInTheDocument()
    expect(screen.getByText("09:00")).toBeInTheDocument()
  })

  it("should tell how many slots are left when there are 2 or fewer", () => {
    render(<DateTimeStep {...defaultProps} />)

    expect(screen.getByText("Restam 2 horários disponíveis.")).toBeInTheDocument()
  })

  it("should show loading state", () => {
    render(<DateTimeStep {...defaultProps} slotsLoading={true} />)

    expect(screen.getByText("Carregando horários...")).toBeInTheDocument()
  })

  it("should show empty state when no slots available", () => {
    render(<DateTimeStep {...defaultProps} slots={[]} />)

    expect(
      screen.getByText(/Todos os horários disponíveis já foram preenchidos/),
    ).toBeInTheDocument()
  })

  it("should call onSelectSlot when clicking a slot", async () => {
    const onSelectSlot = vi.fn()
    const user = userEvent.setup()
    render(<DateTimeStep {...defaultProps} onSelectSlot={onSelectSlot} />)

    await user.click(screen.getByRole("radio", { name: /Sexta, 10\/04, às 20:00/ }))
    expect(onSelectSlot).toHaveBeenCalledWith(
      "11111111-1111-4111-8111-111111111111",
      "2026-04-10",
      "20:00",
      "Sexta-feira",
    )
  })

  it("should disable Próximo button when no slot selected", () => {
    render(<DateTimeStep {...defaultProps} selectedSlotId="" />)
    const nextBtns = screen.getAllByText("Próximo")
    // The navigation button is the one inside a <button> element
    const navBtn = nextBtns.find(el => el.closest("button[type='button']")?.classList.contains("gap-1.5"))
    expect(navBtn?.closest("button")).toBeDisabled()
  })

  it("should enable Próximo button when slot selected", () => {
    render(<DateTimeStep {...defaultProps} selectedSlotId="s1" />)
    const nextBtns = screen.getAllByText("Próximo")
    const navBtn = nextBtns.find(el => el.closest("button[type='button']")?.classList.contains("gap-1.5"))
    expect(navBtn?.closest("button")).not.toBeDisabled()
  })

  it("should highlight only the earliest slot", () => {
    render(<DateTimeStep {...defaultProps} />)
    expect(screen.getAllByText("mais próximo")).toHaveLength(1)
    expect(screen.getByRole("radio", { name: /mais próximo/ })).toHaveTextContent("20:00")
  })

  it("should show the first days and reveal the others on demand", async () => {
    const user = userEvent.setup()
    const slots = Array.from({ length: 7 }, (_, index) => ({
      ...mockFreeSlots[0],
      id: `s-${index}`,
      date: `2026-04-${10 + index}`,
    }))
    render(<DateTimeStep {...defaultProps} slots={slots} />)

    expect(screen.getAllByRole("radio")).toHaveLength(5)
    await user.click(screen.getByRole("button", { name: "Ver mais datas" }))
    expect(screen.getAllByRole("radio")).toHaveLength(7)
    expect(screen.queryByRole("button", { name: "Ver mais datas" })).not.toBeInTheDocument()
  })

  it("should mark only the chosen date when the same slot repeats weekly", () => {
    const slots = ["2026-04-10", "2026-04-17"].map((date) => ({ ...mockFreeSlots[0], id: date, date }))
    render(
      <DateTimeStep
        {...defaultProps}
        slots={slots}
        selectedSlotId={slots[0].slotId}
        selectedSessionDate="2026-04-17"
      />,
    )
    expect(screen.getByRole("radio", { checked: true })).toHaveAccessibleName(/17\/04/)
  })

  it("should offer a retry when the schedule fails to load", async () => {
    const onRetry = vi.fn()
    const user = userEvent.setup()
    render(<DateTimeStep {...defaultProps} slots={[]} slotsError onRetry={onRetry} />)

    await user.click(screen.getByRole("button", { name: "Tentar novamente" }))
    expect(onRetry).toHaveBeenCalledOnce()
  })
})

describe("DateTimeStep — paid slots", () => {
  const defaultProps = {
    slots: [...mockFreeSlots, ...mockPaidSlots],
    slotsLoading: false,
    selectedSlotId: "",
    onSelectSlot: vi.fn(),
    onNext: vi.fn(),
    onBack: vi.fn(),
  }

  it("should render only the available slots it receives", () => {
    // O wizard já filtra por tipo/mentor; o step só descarta indisponíveis.
    render(<DateTimeStep {...defaultProps} slots={mockPaidSlots} />)

    expect(screen.getByText("Segunda")).toBeInTheDocument()
    expect(screen.getByText("Quarta")).toBeInTheDocument()
    // Unavailable paid slot should not show
    // Free slots should not show
    expect(screen.queryByText("Sexta")).not.toBeInTheDocument()
    expect(screen.queryByText("Sábado")).not.toBeInTheDocument()
  })

  it("should show correct empty message for paid", () => {
    render(<DateTimeStep {...defaultProps} slots={[]} />)

    expect(
      screen.getByText(/Todos os horários disponíveis já foram preenchidos/),
    ).toBeInTheDocument()
  })
})
