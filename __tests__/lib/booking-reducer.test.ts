import { describe, it, expect } from "vitest";
import {
  bookingReducer,
  initialBookingState,
  getSteps,
  getStepLabels,
} from "@/lib/types/booking";

describe("bookingReducer", () => {
  it("should return initial state", () => {
    expect(initialBookingState.step).toBe(0);
    expect(initialBookingState.mentoringType).toBe("free");
    expect(initialBookingState.status).toBe("idle");
  });

  it("SET_STEP should update step and direction", () => {
    const state = bookingReducer(initialBookingState, {
      type: "SET_STEP",
      step: 2,
      direction: "forward",
    });
    expect(state.step).toBe(2);
    expect(state.direction).toBe("forward");
  });

  it("SET_STEP backward should set direction backward", () => {
    const midState = { ...initialBookingState, step: 3 };
    const state = bookingReducer(midState, {
      type: "SET_STEP",
      step: 1,
      direction: "backward",
    });
    expect(state.step).toBe(1);
    expect(state.direction).toBe("backward");
  });

  it("SET_MENTORING_TYPE should reset dependent fields", () => {
    const stateWithData = {
      ...initialBookingState,
      mentoringType: "free" as const,
      topicId: "topic-1",
      topicName: "Test Topic",
      slotId: "slot-1",
      sessionDate: "2026-04-10",
      startTime: "14:00",
      dayName: "Quinta",
      customDate: "2026-04-15",
      customTime: "10:00",
    };

    const state = bookingReducer(stateWithData, {
      type: "SET_MENTORING_TYPE",
      mentoringType: "paid",
    });

    expect(state.mentoringType).toBe("paid");
    expect(state.topicId).toBe("");
    expect(state.topicName).toBe("");
    expect(state.slotId).toBe("");
    expect(state.sessionDate).toBe("");
    expect(state.startTime).toBe("");
    expect(state.dayName).toBe("");
    expect(state.customDate).toBe("");
    expect(state.customTime).toBe("");
  });

  it("SET_TOPIC should update topic fields", () => {
    const state = bookingReducer(initialBookingState, {
      type: "SET_TOPIC",
      topicId: "abc-123",
      topicName: "Carreira em programação",
    });
    expect(state.topicId).toBe("abc-123");
    expect(state.topicName).toBe("Carreira em programação");
  });

  it("SET_TOPIC should clear mentor and slot", () => {
    const withChoices = {
      ...initialBookingState,
      topicId: "old",
      topicName: "Old",
      mentorId: "mentor-1",
      mentorName: "Ana",
      slotId: "slot-1",
      sessionDate: "2026-04-10",
      startTime: "20:00",
      dayName: "Sexta-feira",
    };
    const state = bookingReducer(withChoices, {
      type: "SET_TOPIC",
      topicId: "new",
      topicName: "New",
    });
    expect(state.mentorId).toBe("");
    expect(state.mentorName).toBe("");
    expect(state.slotId).toBe("");
    expect(state.sessionDate).toBe("");
    expect(state.startTime).toBe("");
    expect(state.dayName).toBe("");
  });

  it("SET_MENTOR should set mentor and clear slot when mentor changes", () => {
    const withSlot = {
      ...initialBookingState,
      mentorId: "mentor-1",
      mentorName: "Ana",
      slotId: "slot-1",
      sessionDate: "2026-04-10",
    };
    const state = bookingReducer(withSlot, {
      type: "SET_MENTOR",
      mentorId: "mentor-2",
      mentorName: "Bruno",
    });
    expect(state.mentorId).toBe("mentor-2");
    expect(state.mentorName).toBe("Bruno");
    expect(state.slotId).toBe("");
    expect(state.sessionDate).toBe("");
  });

  it("SET_MENTOR with the same mentor should keep the slot", () => {
    const withSlot = {
      ...initialBookingState,
      mentorId: "mentor-1",
      mentorName: "Ana",
      slotId: "slot-1",
    };
    const state = bookingReducer(withSlot, {
      type: "SET_MENTOR",
      mentorId: "mentor-1",
      mentorName: "Ana",
    });
    expect(state.slotId).toBe("slot-1");
  });

  it("SET_MENTORING_TYPE should clear mentor", () => {
    const state = bookingReducer(
      { ...initialBookingState, mentorId: "m", mentorName: "Ana" },
      { type: "SET_MENTORING_TYPE", mentoringType: "paid" },
    );
    expect(state.mentorId).toBe("");
    expect(state.mentorName).toBe("");
  });

  it("SET_FREE_SLOT should update all slot fields", () => {
    const state = bookingReducer(initialBookingState, {
      type: "SET_FREE_SLOT",
      slotId: "slot-1",
      sessionDate: "2026-04-11",
      startTime: "20:00",
      dayName: "Sexta-feira",
    });
    expect(state.slotId).toBe("slot-1");
    expect(state.sessionDate).toBe("2026-04-11");
    expect(state.startTime).toBe("20:00");
    expect(state.dayName).toBe("Sexta-feira");
  });

  it("SET_CUSTOM_DATE should update customDate", () => {
    const state = bookingReducer(initialBookingState, {
      type: "SET_CUSTOM_DATE",
      customDate: "2026-05-01",
    });
    expect(state.customDate).toBe("2026-05-01");
  });

  it("SET_CUSTOM_TIME should update customTime", () => {
    const state = bookingReducer(initialBookingState, {
      type: "SET_CUSTOM_TIME",
      customTime: "15:30",
    });
    expect(state.customTime).toBe("15:30");
  });

  it("SET_CONTACT should update all contact fields", () => {
    const state = bookingReducer(initialBookingState, {
      type: "SET_CONTACT",
      name: "Maria",
      email: "maria@test.com",
      whatsapp: "5585999990000",
    });
    expect(state.name).toBe("Maria");
    expect(state.email).toBe("maria@test.com");
    expect(state.whatsapp).toBe("5585999990000");
  });

  it("SET_NOTES should update notes", () => {
    const state = bookingReducer(initialBookingState, {
      type: "SET_NOTES",
      notes: "Quero falar sobre React",
    });
    expect(state.notes).toBe("Quero falar sobre React");
  });

  it("SET_AUTH should update auth and contact fields", () => {
    const state = bookingReducer(initialBookingState, {
      type: "SET_AUTH",
      isAuthenticated: true,
      menteeId: "user-123",
      name: "Adriano",
      email: "adriano@test.com",
      whatsapp: "5585999990001",
    });
    expect(state.isAuthenticated).toBe(true);
    expect(state.menteeId).toBe("user-123");
    expect(state.name).toBe("Adriano");
    expect(state.email).toBe("adriano@test.com");
    expect(state.whatsapp).toBe("5585999990001");
  });

  it("SET_STATUS should update status and errorMsg", () => {
    const state = bookingReducer(initialBookingState, {
      type: "SET_STATUS",
      status: "error",
      errorMsg: "Algo deu errado",
    });
    expect(state.status).toBe("error");
    expect(state.errorMsg).toBe("Algo deu errado");
  });

  it("SET_STATUS without errorMsg should clear it", () => {
    const errorState = { ...initialBookingState, errorMsg: "old error" };
    const state = bookingReducer(errorState, {
      type: "SET_STATUS",
      status: "loading",
    });
    expect(state.status).toBe("loading");
    expect(state.errorMsg).toBe("");
  });

  it("RESET should return to initial state", () => {
    const modifiedState = {
      ...initialBookingState,
      step: 3,
      mentoringType: "paid" as const,
      topicId: "abc",
      name: "Test",
      status: "error" as const,
    };
    const state = bookingReducer(modifiedState, { type: "RESET" });
    expect(state).toEqual(initialBookingState);
  });
});

describe("triagem", () => {
  it("SET_FOCUS limpa tema, mentor e horário e volta ao fluxo gratuito", () => {
    const state = bookingReducer(
      {
        ...initialBookingState,
        mentoringType: "paid",
        topicId: "t1",
        topicName: "Tema",
        mentorId: "m1",
        slotId: "s1",
        name: "Maria",
      },
      { type: "SET_FOCUS", focus: "carreira" },
    );
    expect(state).toMatchObject({
      focus: "carreira",
      mentoringType: "free",
      topicId: "",
      mentorId: "",
      slotId: "",
      name: "Maria",
    });
  });

  it("guarda momento e objetivo mesmo quando o tema muda", () => {
    let state = bookingReducer(initialBookingState, {
      type: "SET_STAGE",
      menteeStage: "transicao",
    });
    state = bookingReducer(state, { type: "SET_GOAL", menteeGoal: "Escolher um caminho" });
    state = bookingReducer(state, { type: "SET_TOPIC", topicId: "t2", topicName: "Outro" });
    expect(state.menteeStage).toBe("transicao");
    expect(state.menteeGoal).toBe("Escolher um caminho");
  });
});

describe("step config helpers", () => {
  it("free flow asks focus, topic and stage before the schedule", () => {
    expect(getSteps()).toEqual(["focus", "topic", "stage", "datetime", "contact", "materials", "review"]);
  });

  it("free flow with more than one mentor adds the mentor step", () => {
    expect(getSteps({ needsMentor: true })).toEqual([
      "focus",
      "topic",
      "mentor",
      "stage",
      "datetime",
      "contact",
      "materials",
      "review",
    ]);
    expect(getStepLabels({ needsMentor: true })).toEqual([
      "Foco",
      "Tema",
      "Mentor",
      "Seu momento",
      "Data e horário",
      "Seus dados",
      "Materiais",
      "Confirmação",
    ]);
  });

  it("paid flow never has mentor or stage steps", () => {
    expect(getSteps({ mentoringType: "paid", needsMentor: true })).toEqual([
      "focus",
      "topic",
      "datetime",
      "contact",
      "payment",
    ]);
  });
});
