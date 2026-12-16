"use client";

import { useEffect, useReducer, useCallback, useState, useMemo, useRef } from "react";
import {
  bookingReducer,
  initialBookingState,
  getSteps,
  getStepLabels,
  type BookingStepKey,
  type ScheduleSlot,
  type TopicItem,
} from "@/lib/types/booking";
import { groupTopicsByName } from "@/lib/booking/topic-groups";
import { BookingStepper } from "./booking-stepper";
import { BookingSuccess } from "./booking-success";
import { TopicStep } from "./steps/topic-step";
import { DateTimeStep } from "./steps/datetime-step";
import { ContactStep } from "./steps/contact-step";
import { ReviewStep } from "./steps/review-step";
import { PaidPaymentStep } from "./steps/paid-payment-step";
import { MentorStep } from "./steps/mentor-step";
import type { PublicPaidMentorship } from "@/lib/types/database";
import { trackPageEvent } from "@/lib/track-page";

// Fallback topics keep the form readable when topic loading fails.
// Time slots must come from /api/schedule so occupied dates are never offered.
const FALLBACK_TOPICS: TopicItem[] = [
  {
    id: "f1",
    name: "Programação para outras profissões",
    category: "free",
    description: null,
  },
  {
    id: "f2",
    name: "Carreira em programação",
    category: "free",
    description: null,
  },
  {
    id: "f3",
    name: "Preparação para entrevistas",
    category: "free",
    description: null,
  },
  {
    id: "f4",
    name: "Busca de oportunidades",
    category: "free",
    description: null,
  },
  {
    id: "f5",
    name: "Desenvolvimento Web",
    category: "free",
    description: null,
  },
  { id: "f6", name: "Automações RPA", category: "free", description: null },
];

// Tracking best-effort de mentorias pagas (visualização/clique).
// Falhas nunca devem quebrar o fluxo de agendamento.
async function trackPaidMentorshipEvent(id: string, event: "view" | "click") {
  try {
    await fetch(`/api/paid-mentorships/${id}/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event }),
      keepalive: true,
    });
  } catch {
    // ignora
  }
}

// Formato de /api/topics (inclui mentor de cada tema)
interface ApiTopic {
  id: string;
  name: string;
  category: "free" | "paid";
  description: string | null;
  mentor_id?: string | null;
  mentor_name?: string | null;
  mentor_avatar_url?: string | null;
}

interface UnifiedBookingFormProps {
  defaultType?: string;
  /** `?mentor=<id>`: mostra só os temas desse mentor */
  mentorFilterId?: string | null;
}

export function UnifiedBookingForm({
  mentorFilterId = null,
}: UnifiedBookingFormProps = {}) {
  const [state, dispatch] = useReducer(bookingReducer, initialBookingState);

  // API data
  const [slots, setSlots] = useState<ScheduleSlot[]>([]);
  const [topics, setTopics] = useState<ApiTopic[]>([]);
  // Filtro por mentor vindo da home; o visitante pode limpá-lo.
  const [activeMentorFilter, setActiveMentorFilter] = useState<string | null>(
    mentorFilterId,
  );
  const [paidMentorships, setPaidMentorships] = useState<
    PublicPaidMentorship[]
  >([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [scheduleLoadError, setScheduleLoadError] = useState(false);
  const [materialsToken, setMaterialsToken] = useState<string>();
  const viewedPaid = useRef<Set<string>>(new Set());

  // Load schedule + topics + paid mentorships + auth
  useEffect(() => {
    const loadJson = async (url: string) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Falha ao carregar ${url}`);
      return response.json();
    };

    Promise.allSettled([
      loadJson("/api/schedule"),
      loadJson("/api/topics"),
      loadJson("/api/paid-mentorships"),
    ])
      .then(([scheduleResult, topicsResult, paidResult]) => {
        const scheduleData =
          scheduleResult.status === "fulfilled" ? scheduleResult.value : null;
        const topicsData =
          topicsResult.status === "fulfilled" ? topicsResult.value : null;
        const paidData =
          paidResult.status === "fulfilled" ? paidResult.value : null;

        if (Array.isArray(scheduleData?.schedule)) {
          setSlots(scheduleData.schedule);
          setScheduleLoadError(false);
        } else {
          setSlots([]);
          setScheduleLoadError(true);
        }

        if (Array.isArray(topicsData?.topics)) {
          setTopics(topicsData.topics);
        } else {
          setTopics(FALLBACK_TOPICS as ApiTopic[]);
        }

        if (Array.isArray(paidData?.data)) {
          setPaidMentorships(paidData.data);
        }
      })
      .finally(() => setDataLoading(false));

    fetch("/api/auth/me")
      .then((r) => r.json())
      .then(({ user }) => {
        if (user) {
          dispatch({
            type: "SET_AUTH",
            isAuthenticated: true,
            menteeId: user.id,
            name: user.full_name || "",
            email: user.email || "",
            whatsapp: user.whatsapp || "",
          });
        }
      })
      .catch(() => {});
  }, []);

  // Registra uma visualização por mentoria paga exibida (uma vez por carregamento).
  useEffect(() => {
    for (const pm of paidMentorships) {
      if (!viewedPaid.current.has(pm.id)) {
        viewedPaid.current.add(pm.id);
        void trackPaidMentorshipEvent(pm.id, "view");
      }
    }
  }, [paidMentorships]);

  // Um novo `?mentor=` (ex.: clique em outro card da home) reaplica o filtro
  // e volta o wizard ao início.
  useEffect(() => {
    setActiveMentorFilter(mentorFilterId);
    if (mentorFilterId) {
      dispatch({ type: "SET_TOPIC", topicId: "", topicName: "" });
      dispatch({ type: "SET_STEP", step: 0, direction: "backward" });
    }
  }, [mentorFilterId]);

  // Filtro só vale se o mentor tiver algo a oferecer; id inválido = sem filtro.
  const mentorFilter = useMemo(() => {
    if (!activeMentorFilter) return null;
    const hasItems =
      topics.some(
        (t) => t.category === "free" && t.mentor_id === activeMentorFilter,
      ) || paidMentorships.some((pm) => pm.mentor_id === activeMentorFilter);
    return hasItems ? activeMentorFilter : null;
  }, [activeMentorFilter, topics, paidMentorships]);

  const filterMentorName = useMemo(() => {
    if (!mentorFilter) return "";
    return (
      topics.find((t) => t.mentor_id === mentorFilter)?.mentor_name?.trim() ||
      ""
    );
  }, [mentorFilter, topics]);

  // Gratuitas agrupadas por nome (um item por tema, com os mentores que o
  // oferecem) + mentorias pagas. Gratuitas primeiro.
  const allTopics: TopicItem[] = useMemo(() => {
    const freeTopics = topics.filter(
      (t) =>
        t.category === "free" && (!mentorFilter || t.mentor_id === mentorFilter),
    );
    const freeItems: TopicItem[] = groupTopicsByName(
      freeTopics.map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description,
        mentorId: t.mentor_id ?? null,
        mentorName: t.mentor_name ?? null,
        avatarUrl: t.mentor_avatar_url ?? null,
      })),
    ).map((group) => ({
      id: group.key,
      name: group.name,
      category: "free" as const,
      description: group.description,
      mentorOptions: group.options,
    }));
    const paidItems: TopicItem[] = paidMentorships
      .filter((pm) => !mentorFilter || pm.mentor_id === mentorFilter)
      .map((pm) => ({
        id: `paid-${pm.id}`,
        name: pm.title,
        category: "paid" as const,
        description: pm.description,
        amountCents: pm.amount_cents,
        currency: pm.currency,
        paidMentorshipId: pm.id,
        imageUrl: pm.image_url,
        mentorId: pm.mentor_id ?? null,
      }));
    return [...freeItems, ...paidItems];
  }, [topics, paidMentorships, mentorFilter]);

  const selectedTopic = useMemo(
    () => allTopics.find((t) => t.id === state.topicId) ?? null,
    [allTopics, state.topicId],
  );
  const mentorOptions = useMemo(
    () =>
      state.mentoringType === "free" ? selectedTopic?.mentorOptions ?? [] : [],
    [state.mentoringType, selectedTopic],
  );
  const needsMentor = mentorOptions.length > 1;

  // Count available free slots for scarcity cue
  const availableFreeSlots = useMemo(
    () => slots.filter((s) => s.isAvailable && s.slotType === "free").length,
    [slots],
  );

  const steps = getSteps(state.mentoringType, needsMentor);
  const stepLabels = getStepLabels(state.mentoringType, needsMentor);
  const totalSteps = steps.length;
  const currentKey: BookingStepKey = steps[state.step] ?? steps[0];
  const stepIndex = (key: BookingStepKey) => steps.indexOf(key);

  // Slots do mentor escolhido (pagas: mentor da mentoria paga). Sem mentor
  // definido (ex.: temas de fallback) mostra todos.
  const slotMentorId =
    state.mentoringType === "paid"
      ? selectedTopic?.mentorId ?? ""
      : state.mentorId;
  const visibleSlots = useMemo(
    () =>
      slots.filter(
        (s) =>
          s.isAvailable &&
          s.slotType === (state.mentoringType === "paid" ? "paid" : "free") &&
          (!slotMentorId || !s.mentorId || s.mentorId === slotMentorId),
      ),
    [slots, state.mentoringType, slotMentorId],
  );

  const goToStep = useCallback(
    (step: number) => {
      const direction = step > state.step ? "forward" : "backward";
      dispatch({ type: "SET_STEP", step, direction });
    },
    [state.step],
  );

  const goNext = useCallback(() => {
    if (state.step < totalSteps - 1) {
      goToStep(state.step + 1);
    }
  }, [state.step, totalSteps, goToStep]);

  const goBack = useCallback(() => {
    if (state.step > 0) {
      goToStep(state.step - 1);
    }
  }, [state.step, goToStep]);

  const handleSelectTopic = useCallback(
    (id: string, name: string, category: string) => {
      dispatch({ type: "SET_TOPIC", topicId: id, topicName: name });

      if (category === "paid") {
        if (id.startsWith("paid-")) {
          void trackPaidMentorshipEvent(id.slice("paid-".length), "click");
        }
        if (state.mentoringType !== "paid") {
          dispatch({ type: "SET_MENTORING_TYPE", mentoringType: "paid" });
          // Re-set topic since SET_MENTORING_TYPE clears it
          dispatch({ type: "SET_TOPIC", topicId: id, topicName: name });
        }
      } else if (category === "free" && state.mentoringType !== "free") {
        dispatch({ type: "SET_MENTORING_TYPE", mentoringType: "free" });
        dispatch({ type: "SET_TOPIC", topicId: id, topicName: name });
      }

      if (category === "free") {
        // Tema com um único mentor: definido automaticamente (sem etapa extra).
        const options = allTopics.find((t) => t.id === id)?.mentorOptions ?? [];
        if (options.length === 1 && options[0].mentorId) {
          dispatch({
            type: "SET_MENTOR",
            mentorId: options[0].mentorId,
            mentorName: options[0].mentorName,
          });
        }
      }
    },
    [state.mentoringType, allTopics],
  );

  async function handleSubmit() {
    dispatch({ type: "SET_STATUS", status: "loading" });

    try {
      const body: Record<string, string | boolean> = {
        name: state.name,
        email: state.email,
        whatsapp: state.whatsapp,
        day: state.dayName,
        time: state.startTime,
        topic: state.topicName,
        isReturningMentee: state.isReturningMentee,
      };

      if (state.sessionDate) {
        body.sessionDate = state.sessionDate;
      }

      if (state.slotId) {
        body.slotId = state.slotId;
      }

      // topicId real é o do tema do mentor escolhido (os itens do wizard são
      // grupos por nome).
      const chosenOption =
        selectedTopic?.mentorOptions?.find(
          (o) => o.mentorId === state.mentorId,
        ) ?? selectedTopic?.mentorOptions?.[0];
      const realTopicId = chosenOption?.topicId || state.topicId;
      if (realTopicId) {
        body.topicId = realTopicId;
      }

      if (state.mentorId) {
        body.mentorId = state.mentorId;
      }

      if (!state.isReturningMentee && state.originCategory) {
        body.originCategory = state.originCategory;
      }

      if (!state.isReturningMentee && state.originDescription.trim()) {
        body.originDescription = state.originDescription.trim();
      }

      const res = await fetch("/api/booking", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Erro ao enviar");
      }

      const result = await res.json().catch(() => null);
      setMaterialsToken(result?.materialsToken);
      dispatch({ type: "SET_STATUS", status: "success" });
      void trackPageEvent("click", "booking_submit", "/");
    } catch (err) {
      dispatch({
        type: "SET_STATUS",
        status: "error",
        errorMsg:
          err instanceof Error ? err.message : "Erro ao enviar solicitação",
      });
    }
  }

  if (state.status === "success") {
    return (
      <BookingSuccess
        email={state.email}
        materialsToken={materialsToken}
        onReset={() => dispatch({ type: "RESET" })}
      />
    );
  }

  // Find the selected paid mentorship (if paid flow)
  const selectedPaidMentorship =
    state.mentoringType === "paid"
      ? paidMentorships.find((pm) => state.topicId === `paid-${pm.id}`)
      : null;

  const contactStep = (
    <ContactStep
      name={state.name}
      email={state.email}
      whatsapp={state.whatsapp}
      notes={state.notes}
      {...(state.mentoringType === "paid"
        ? { document: state.document, mentoringType: state.mentoringType }
        : {})}
      isReturningMentee={state.isReturningMentee}
      originCategory={state.originCategory}
      originDescription={state.originDescription}
      isAuthenticated={state.isAuthenticated}
      onChangeName={(v) =>
        dispatch({
          type: "SET_CONTACT",
          name: v,
          email: state.email,
          whatsapp: state.whatsapp,
        })
      }
      onChangeEmail={(v) =>
        dispatch({
          type: "SET_CONTACT",
          name: state.name,
          email: v,
          whatsapp: state.whatsapp,
        })
      }
      onChangeWhatsapp={(v) =>
        dispatch({
          type: "SET_CONTACT",
          name: state.name,
          email: state.email,
          whatsapp: v,
        })
      }
      onChangeNotes={(v) => dispatch({ type: "SET_NOTES", notes: v })}
      onChangeDocument={(v) => dispatch({ type: "SET_DOCUMENT", document: v })}
      onChangeReturningMentee={(v) =>
        dispatch({ type: "SET_RETURNING_MENTEE", isReturningMentee: v })
      }
      onChangeOrigin={(originCategory, originDescription) =>
        dispatch({
          type: "SET_ORIGIN",
          originCategory,
          originDescription,
        })
      }
      onNext={goNext}
      onBack={goBack}
    />
  );

  // Free: Tema → (Mentor) → Data e horário → Seus dados → Confirmação
  // Paid: Tema → Horário → Seus dados → Pagamento
  function renderStep() {
    switch (currentKey) {
      case "topic":
        return (
          <div className="flex flex-col gap-3">
            {mentorFilter && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
                <span className="text-muted-foreground">
                  Temas de{" "}
                  <span className="font-medium text-foreground">
                    {filterMentorName || "mentor selecionado"}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setActiveMentorFilter(null);
                    dispatch({ type: "SET_TOPIC", topicId: "", topicName: "" });
                  }}
                  className="font-medium text-primary hover:underline"
                >
                  Ver todos os mentores
                </button>
              </div>
            )}
            <TopicStep
              topics={allTopics}
              selectedTopicId={state.topicId}
              loading={dataLoading}
              availableFreeSlots={availableFreeSlots}
              onSelect={handleSelectTopic}
              onNext={goNext}
              onBack={() => {}}
            />
          </div>
        );
      case "mentor":
        return (
          <MentorStep
            topicName={state.topicName}
            options={mentorOptions}
            selectedMentorId={state.mentorId}
            onSelect={(mentorId, mentorName) =>
              dispatch({ type: "SET_MENTOR", mentorId, mentorName })
            }
            onNext={goNext}
            onBack={goBack}
          />
        );
      case "datetime":
        return (
          <DateTimeStep
            slots={visibleSlots}
            slotsLoading={dataLoading}
            slotsError={scheduleLoadError}
            selectedSlotId={state.slotId}
            selectedSessionDate={state.sessionDate}
            onSelectSlot={(id, date, time, day) =>
              dispatch({
                type: "SET_FREE_SLOT",
                slotId: id,
                sessionDate: date,
                startTime: time,
                dayName: day,
              })
            }
            onNext={goNext}
            onBack={goBack}
          />
        );
      case "contact":
        return contactStep;
      case "review":
        return (
          <ReviewStep
            state={state}
            onGoToStep={goToStep}
            onSubmit={handleSubmit}
            stepIndexes={{
              topic: stepIndex("topic"),
              mentor: needsMentor ? stepIndex("mentor") : undefined,
              datetime: stepIndex("datetime"),
              contact: stepIndex("contact"),
            }}
          />
        );
      case "payment":
        return selectedPaidMentorship ? (
          <PaidPaymentStep
            state={state}
            paidMentorship={selectedPaidMentorship}
            onBack={goBack}
          />
        ) : null;
      default:
        return null;
    }
  }

  return (
    <BookingStepper
      steps={[...stepLabels]}
      currentStep={state.step}
      direction={state.direction}
    >
      {renderStep()}
    </BookingStepper>
  );
}
