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
import {
  findCatalogTopic,
  getSuggestedTopicSlug,
  getTopicsForFocus,
  TOPIC_CATALOG,
  type FocusValue,
  type TopicTrack,
} from "@/lib/booking/topic-catalog";
import { BookingStepper } from "./booking-stepper";
import { BookingSuccess } from "./booking-success";
import { FocusStep } from "./steps/focus-step";
import { StageStep } from "./steps/stage-step";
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
const FALLBACK_TOPICS: TopicItem[] = TOPIC_CATALOG.map((topic) => ({
  id: `catalog-${topic.slug}`,
  name: topic.name,
  category: "free",
  description: topic.description,
}));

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
  track?: TopicTrack | null;
  mentor_id?: string | null;
  mentor_name?: string | null;
  mentor_avatar_url?: string | null;
}

// "Tema" é sempre a segunda etapa, nos fluxos gratuito e pago.
const TOPIC_STEP = 1;

interface UnifiedBookingFormProps {
  /** `?mentor=<id>`: mostra só os temas desse mentor */
  mentorFilterId?: string | null;
  /** `?tema=<id ou slug>`: abre o wizard com esse tema já escolhido */
  topicSlug?: string | null;
}

export function UnifiedBookingForm({
  mentorFilterId = null,
  topicSlug = null,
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
  const [loadAttempt, setLoadAttempt] = useState(0);
  // "Ver todos os temas": ignora a rota da triagem.
  const [showAllTopics, setShowAllTopics] = useState(false);
  const appliedTopicSlug = useRef<string | null>(null);
  const viewedPaid = useRef<Set<string>>(new Set());

  // Agenda, temas e mentorias pagas. Roda de novo em "Tentar novamente".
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
  }, [loadAttempt]);

  useEffect(() => {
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
  // e abre direto nos temas: quem escolheu o mentor não precisa da triagem.
  useEffect(() => {
    setActiveMentorFilter(mentorFilterId);
    if (mentorFilterId) {
      dispatch({ type: "SET_FOCUS", focus: "" });
      dispatch({ type: "SET_STATUS", status: "idle" });
      dispatch({ type: "SET_STEP", step: TOPIC_STEP, direction: "forward" });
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
      track: freeTopics.find((t) => t.id === group.options[0].topicId)?.track,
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

  // A triagem reduz só as gratuitas; as pagas seguem em bloco próprio.
  const { visibleTopics, hasHiddenTopics } = useMemo(() => {
    const free = allTopics.filter((t) => t.category === "free");
    const paid = allTopics.filter((t) => t.category === "paid");
    const route = showAllTopics ? free : getTopicsForFocus(state.focus, free);
    return {
      visibleTopics: [...route, ...paid],
      hasHiddenTopics: route.length < free.length,
    };
  }, [allTopics, showAllTopics, state.focus]);

  const steps = getSteps({ mentoringType: state.mentoringType, needsMentor });
  const stepLabels = getStepLabels({
    mentoringType: state.mentoringType,
    needsMentor,
  });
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

  const handleSelectFocus = useCallback(
    (focus: FocusValue) => {
      // Voltar e tocar na mesma resposta não descarta o tema já escolhido.
      if (focus === state.focus) return;
      setShowAllTopics(false);
      dispatch({ type: "SET_FOCUS", focus });

      const suggestedSlug = getSuggestedTopicSlug(focus);
      const suggested =
        suggestedSlug &&
        allTopics.find(
          (t) =>
            t.category === "free" &&
            findCatalogTopic(t.name)?.slug === suggestedSlug,
        );
      if (suggested) handleSelectTopic(suggested.id, suggested.name, "free");
    },
    [state.focus, allTopics, handleSelectTopic],
  );

  function handleSkipFocus() {
    if (state.focus) dispatch({ type: "SET_FOCUS", focus: "" });
    goToStep(TOPIC_STEP);
  }

  // `?tema=` (cards de temas da home): pré-seleciona o tema uma única vez e segue
  // para a próxima pergunta. Tema fora do ar cai na lista completa.
  useEffect(() => {
    if (!topicSlug) {
      appliedTopicSlug.current = null;
      return;
    }
    if (
      dataLoading ||
      appliedTopicSlug.current === topicSlug ||
      activeMentorFilter !== mentorFilterId
    ) {
      return;
    }
    appliedTopicSlug.current = topicSlug;

    dispatch({ type: "SET_FOCUS", focus: "" });
    dispatch({ type: "SET_STATUS", status: "idle" });
    const topic = allTopics.find(
      (t) =>
        t.category === "free" &&
        (findCatalogTopic(t.name)?.slug === topicSlug ||
          t.mentorOptions?.some((option) => option.topicId === topicSlug)),
    );
    if (topic) handleSelectTopic(topic.id, topic.name, "free");
    dispatch({
      type: "SET_STEP",
      step: topic ? TOPIC_STEP + 1 : TOPIC_STEP,
      direction: "forward",
    });
  }, [
    topicSlug,
    dataLoading,
    allTopics,
    activeMentorFilter,
    mentorFilterId,
    handleSelectTopic,
  ]);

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

      if (state.menteeStage) {
        body.menteeStage = state.menteeStage;
      }

      if (state.menteeGoal.trim()) {
        body.menteeGoal = state.menteeGoal.trim();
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
        summary={`${state.topicName}${
          state.sessionDate
            ? `, ${state.sessionDate.slice(8, 10)}/${state.sessionDate.slice(5, 7)} às ${state.startTime}`
            : ""
        }`}
        materialsToken={materialsToken}
        onReset={() => {
          // O horário recém-reservado não pode ser oferecido de novo.
          setDataLoading(true);
          setLoadAttempt((attempt) => attempt + 1);
          setShowAllTopics(false);
          dispatch({ type: "RESET" });
        }}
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

  // Gratuita: Foco → Tema → (Mentor) → Seu momento → Data e horário → Seus dados → Confirmação
  // Paga: Foco → Tema → Data e horário → Seus dados → Pagamento
  function renderStep() {
    switch (currentKey) {
      case "focus":
        return (
          <FocusStep
            selected={state.focus}
            onSelect={handleSelectFocus}
            onSkip={handleSkipFocus}
            onNext={goNext}
          />
        );
      case "stage":
        return (
          <StageStep
            stage={state.menteeStage}
            goal={state.menteeGoal}
            onChangeStage={(menteeStage) =>
              dispatch({ type: "SET_STAGE", menteeStage })
            }
            onChangeGoal={(menteeGoal) =>
              dispatch({ type: "SET_GOAL", menteeGoal })
            }
            onNext={goNext}
            onBack={goBack}
          />
        );
      case "topic":
        return (
          <div className="flex flex-col gap-3">
            {mentorFilter && (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-primary/5 px-3 text-sm">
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
                  className="min-h-11 shrink-0 font-medium text-primary hover:underline"
                >
                  Ver todos os mentores
                </button>
              </div>
            )}
            <TopicStep
              topics={visibleTopics}
              selectedTopicId={state.topicId}
              loading={dataLoading}
              suggestedSlug={getSuggestedTopicSlug(state.focus)}
              onShowAll={
                hasHiddenTopics ? () => setShowAllTopics(true) : undefined
              }
              onSelect={handleSelectTopic}
              onNext={goNext}
              onBack={goBack}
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
            onRetry={() => {
              setDataLoading(true);
              setLoadAttempt((attempt) => attempt + 1);
            }}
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
              stage: stepIndex("stage"),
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
