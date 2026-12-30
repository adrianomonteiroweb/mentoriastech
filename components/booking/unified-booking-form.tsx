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
import { groupTopicsByName, normalizeTopicName } from "@/lib/booking/topic-groups";
import {
  findCatalogTopic,
  getSuggestedTopicSlug,
  getTopicsForFocus,
  TOPIC_CATALOG,
  type FocusValue,
  type TopicTrack,
} from "@/lib/booking/topic-catalog";
import { getMissingExtras, parseTopicExtras } from "@/lib/booking/topic-extras";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BookingStepper } from "./booking-stepper";
import { BookingSaved } from "./booking-saved";
import { BookingSuccess } from "./booking-success";
import { StepHeading } from "./step-heading";
import { FocusStep } from "./steps/focus-step";
import { StageStep } from "./steps/stage-step";
import { TopicStep } from "./steps/topic-step";
import { DateTimeStep } from "./steps/datetime-step";
import { ContactStep } from "./steps/contact-step";
import { ReviewStep } from "./steps/review-step";
import { MaterialsStep } from "./steps/materials-step";
import { PaidPaymentStep } from "./steps/paid-payment-step";
import { ExtrasStep } from "./steps/extras-step";
import { MentorStep } from "./steps/mentor-step";
import type { PublicPaidMentorship } from "@/lib/types/database";
import type { BookingAnswers } from "@/lib/booking/answers-schema";
import type { BookingDraftDetails } from "@/lib/booking/drafts";
import {
  clearLocalBookingDraft,
  EMPTY_MATERIALS,
  loadLocalBookingDraft,
  saveLocalBookingDraft,
  type LocalBookingDraft,
  type MaterialsState,
} from "@/lib/offline/booking-draft-store";
import { trackPageEvent } from "@/lib/track-page";

// Fallback topics keep the form readable when topic loading fails.
// Time slots must come from /api/schedule so occupied dates are never offered.
const FALLBACK_TOPICS: ApiTopic[] = TOPIC_CATALOG.map((topic) => ({
  id: `catalog-${topic.slug}`,
  name: topic.name,
  category: "free",
  description: topic.description,
  requires_materials: topic.requiresMaterials,
  extras: topic.extras,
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
  requires_materials?: boolean | null;
  extras?: unknown;
  mentor_id?: string | null;
  mentor_name?: string | null;
  mentor_avatar_url?: string | null;
}

/** Tema do mentor escolhido: os itens do wizard são grupos por nome. */
function findMentorOption(topic: TopicItem | null | undefined, mentorId: string) {
  return (
    topic?.mentorOptions?.find((option) => option.mentorId === mentorId) ??
    topic?.mentorOptions?.[0]
  );
}

/** O que o admin configurou para a solicitação deste tema. */
function getTopicForm(topics: ApiTopic[], topicId: string | undefined) {
  const topic = topics.find((t) => t.id === topicId);
  return {
    requiresMaterials: topic?.requires_materials ?? true,
    extras: parseTopicExtras(topic?.extras),
  };
}

// "Tema" é sempre a segunda etapa, nos fluxos gratuito e pago.
const TOPIC_STEP = 1;

/** Rascunho salvo no servidor, aberto por Minhas Mentorias. */
export interface InitialBookingDraft {
  token: string;
  answers: BookingAnswers;
  details: BookingDraftDetails;
}

type RestorableDraft = Omit<LocalBookingDraft, "savedAt">;

function toRestorableDraft({
  token,
  answers,
  details,
}: InitialBookingDraft): RestorableDraft {
  return {
    token,
    holdUntil: details.holdUntil,
    stepKey: "materials",
    materials: { ...EMPTY_MATERIALS, ...details.materials },
    state: {
      ...initialBookingState,
      topicId: answers.topicId ?? "",
      topicName: answers.topic,
      mentorId: answers.mentorId ?? "",
      slotId: answers.slotId ?? "",
      sessionDate: answers.sessionDate ?? "",
      startTime: answers.time,
      dayName: answers.day,
      menteeStage: answers.menteeStage ?? "",
      menteeGoal: answers.menteeGoal ?? "",
      name: answers.name ?? "",
      email: answers.email,
      whatsapp: answers.whatsapp ?? "",
      isReturningMentee: answers.isReturningMentee ?? false,
      originCategory: answers.originCategory ?? "",
      originDescription: answers.originDescription ?? "",
      topicContext: details.topicContext,
    },
  };
}

function formatHold(holdUntil: string | null) {
  if (!holdUntil || new Date(holdUntil) <= new Date()) return undefined;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  })
    .format(new Date(holdUntil))
    .replace(",", " às");
}

class RequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

interface UnifiedBookingFormProps {
  /** `?mentor=<id>`: mostra só os temas desse mentor */
  mentorFilterId?: string | null;
  /** `?tema=<id ou slug>`: abre o wizard com esse tema já escolhido */
  topicSlug?: string | null;
  /** Continua um rascunho em vez de começar do zero */
  initialDraft?: InitialBookingDraft | null;
}

export function UnifiedBookingForm({
  mentorFilterId = null,
  topicSlug = null,
  initialDraft = null,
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
  // Rascunho: token de acesso, reserva do horário e materiais.
  const tokenRef = useRef<string | null>(initialDraft?.token ?? null);
  const [holdUntil, setHoldUntil] = useState<string | null>(null);
  const [materials, setMaterials] = useState<MaterialsState>(EMPTY_MATERIALS);
  const [savedResumes, setSavedResumes] = useState<
    { id: string; label: string }[]
  >(initialDraft?.details.savedResumes ?? []);
  const [saving, setSaving] = useState(false);
  const [stepError, setStepError] = useState("");
  const [savedMissing, setSavedMissing] = useState<string[] | null>(null);
  // Encontrado neste aparelho, aguardando a pessoa decidir se continua.
  const [localDraft, setLocalDraft] = useState<LocalBookingDraft | null>(null);
  const [localReady, setLocalReady] = useState(Boolean(initialDraft));
  const [restoring, setRestoring] = useState<RestorableDraft | null>(() =>
    initialDraft ? toRestorableDraft(initialDraft) : null,
  );
  const [loadAttempt, setLoadAttempt] = useState(0);
  // "Ver todos os temas": ignora a rota da triagem.
  const [showAllTopics, setShowAllTopics] = useState(false);
  const appliedTopicSlug = useRef<string | null>(null);
  const viewedPaid = useRef<Set<string>>(new Set());

  function draftHeaders(): Record<string, string> {
    return tokenRef.current
      ? { Authorization: `Bearer ${tokenRef.current}` }
      : {};
  }

  function reloadSchedule() {
    setDataLoading(true);
    setLoadAttempt((attempt) => attempt + 1);
  }

  // Agenda, temas e mentorias pagas. Roda de novo em "Tentar novamente".
  useEffect(() => {
    let active = true;
    const loadJson = async (url: string, init?: RequestInit) => {
      const response = await (init ? fetch(url, init) : fetch(url));
      if (!response.ok) throw new Error(`Falha ao carregar ${url}`);
      return response.json();
    };

    Promise.allSettled([
      // Com o token, a reserva do próprio rascunho não aparece como ocupada.
      loadJson("/api/schedule", { headers: draftHeaders() }),
      loadJson("/api/topics"),
      loadJson("/api/paid-mentorships"),
    ])
      .then(([scheduleResult, topicsResult, paidResult]) => {
        if (!active) return;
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
          setTopics(FALLBACK_TOPICS);
        }

        if (Array.isArray(paidData?.data)) {
          setPaidMentorships(paidData.data);
        }
      })
      .finally(() => {
        if (active) setDataLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadAttempt]);

  useEffect(() => {
    if (initialDraft) return;
    void loadLocalBookingDraft().then((draft) => {
      setLocalDraft(draft);
      setLocalReady(true);
    });
  }, [initialDraft]);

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

  const chosenTopicId = findMentorOption(selectedTopic, state.mentorId)?.topicId;
  const { requiresMaterials: topicRequiresMaterials, extras: topicExtras } =
    useMemo(() => getTopicForm(topics, chosenTopicId), [topics, chosenTopicId]);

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

  const steps = getSteps({
    mentoringType: state.mentoringType,
    needsMentor,
    requiresMaterials: topicRequiresMaterials,
    hasExtras: topicExtras.length > 0,
  });
  const stepLabels = getStepLabels({
    mentoringType: state.mentoringType,
    needsMentor,
    requiresMaterials: topicRequiresMaterials,
    hasExtras: topicExtras.length > 0,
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
      if (step > state.step) setStepError("");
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

  // Retoma um rascunho quando agenda e temas atuais estiverem carregados. O que
  // deixou de existir (tema ou horário) leva de volta à etapa correspondente.
  useEffect(() => {
    if (!restoring || dataLoading) return;
    // Rascunhos salvos antes de um campo existir voltam com o valor inicial dele.
    const saved = { ...initialBookingState, ...restoring.state };
    const topic = allTopics.find(
      (t) =>
        t.category === "free" &&
        (t.id === saved.topicId ||
          t.mentorOptions?.some((o) => o.topicId === saved.topicId) ||
          normalizeTopicName(t.name) === normalizeTopicName(saved.topicName)),
    );
    const options = topic?.mentorOptions ?? [];
    const mentor =
      options.find((o) => o.mentorId === saved.mentorId) ??
      (options.length === 1 ? options[0] : undefined);
    const slotIsFree =
      scheduleLoadError ||
      slots.some(
        (s) =>
          s.isAvailable &&
          s.slotId === saved.slotId &&
          s.date === saved.sessionDate,
      );
    const form = getTopicForm(topics, findMentorOption(topic, saved.mentorId)?.topicId);
    const restoredSteps = getSteps({
      needsMentor: options.length > 1,
      requiresMaterials: form.requiresMaterials,
      hasExtras: form.extras.length > 0,
    });

    let stepKey = restoring.stepKey;
    // O tema pode não pedir (ou ter deixado de pedir) a etapa em que parou.
    if (
      (stepKey === "materials" || stepKey === "extras") &&
      !restoredSteps.includes(stepKey)
    ) {
      stepKey =
        getMissingExtras(form.extras, saved.topicContext).length > 0
          ? "extras"
          : "review";
    }
    let next = {
      ...saved,
      topicId: topic?.id ?? "",
      mentorId: mentor?.mentorId ?? "",
      mentorName: mentor?.mentorName ?? "",
    };
    if (saved.sessionDate && !slotIsFree) {
      next = {
        ...next,
        slotId: "",
        sessionDate: "",
        startTime: "",
        dayName: "",
      };
    }
    if (saved.topicName && !topic) {
      stepKey = "topic";
      setStepError("O tema que você escolheu saiu do ar. Escolha outro.");
    } else if (saved.sessionDate && !slotIsFree) {
      stepKey = "datetime";
      setStepError(
        "O horário que você tinha escolhido não está mais disponível. Escolha outro; o resto está salvo.",
      );
    }

    tokenRef.current = restoring.token;
    setHoldUntil(restoring.holdUntil);
    setMaterials(restoring.materials);
    dispatch({
      type: "RESTORE",
      state: { ...next, step: Math.max(0, restoredSteps.indexOf(stepKey)) },
    });
    setRestoring(null);
  }, [restoring, dataLoading, topics, allTopics, slots, scheduleLoadError]);

  // Guarda o progresso neste aparelho a cada mudança (só o fluxo gratuito).
  useEffect(() => {
    if (!localReady || localDraft || restoring) return;
    if (state.status === "success" || state.mentoringType !== "free") return;
    if (!state.focus && !state.topicId) return;
    const timer = setTimeout(() => {
      void saveLocalBookingDraft({
        state,
        stepKey: currentKey,
        materials,
        token: tokenRef.current,
        holdUntil,
      });
    }, 400);
    return () => clearTimeout(timer);
  }, [localReady, localDraft, restoring, state, currentKey, materials, holdUntil]);

  function continueLocalDraft(draft: LocalBookingDraft) {
    tokenRef.current = draft.token;
    // O atalho da URL (?mentor= ou ?tema=) não pode sobrepor o que foi retomado.
    setActiveMentorFilter(null);
    appliedTopicSlug.current = topicSlug;
    setRestoring(draft);
    setLocalDraft(null);
    reloadSchedule();
  }

  function discardLocalDraft(draft: LocalBookingDraft) {
    void clearLocalBookingDraft();
    setLocalDraft(null);
    if (draft.token) {
      // Libera o horário reservado.
      void fetch("/api/booking/draft", {
        method: "DELETE",
        headers: { Authorization: `Bearer ${draft.token}` },
      })
        .catch(() => {})
        .then(reloadSchedule);
    }
  }

  async function request(url: string, body?: BodyInit) {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        ...draftHeaders(),
        ...(typeof body === "string"
          ? { "Content-Type": "application/json" }
          : {}),
      },
      body,
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      throw new RequestError(
        data?.error || "Erro ao enviar",
        res.status,
        data?.code,
      );
    }
    return data;
  }

  /** Salva as respostas no servidor, o que também reserva o horário. */
  async function saveDraft() {
    const isNew = !state.isReturningMentee;

    const data: BookingDraftDetails & { token: string } = await request(
      "/api/booking/draft",
      JSON.stringify({
        name: state.name || undefined,
        email: state.email,
        whatsapp: state.whatsapp || undefined,
        day: state.dayName,
        time: state.startTime,
        topic: state.topicName,
        isReturningMentee: state.isReturningMentee,
        sessionDate: state.sessionDate || undefined,
        slotId: state.slotId || undefined,
        topicId: chosenTopicId || state.topicId || undefined,
        mentorId: state.mentorId || undefined,
        menteeStage: state.menteeStage || undefined,
        menteeGoal: state.menteeGoal.trim() || undefined,
        originCategory: (isNew && state.originCategory) || undefined,
        originDescription:
          (isNew && state.originDescription.trim()) || undefined,
        topicContext:
          Object.keys(state.topicContext).length > 0
            ? state.topicContext
            : undefined,
      }),
    );
    tokenRef.current = data.token;
    setHoldUntil(data.holdUntil);
    setSavedResumes(data.savedResumes);
    // O que foi preenchido na tela vale mais do que o que veio do servidor.
    setMaterials((prev) => ({
      ...prev,
      ...(prev.file
        ? { fileUploaded: prev.fileUploaded && Boolean(data.materials.resumeId) }
        : {
            resumeId: data.materials.resumeId,
            resumeName: data.materials.resumeName,
          }),
      linkedin: prev.linkedin || data.materials.linkedin,
      github: prev.github || data.materials.github,
      portfolio: prev.portfolio || data.materials.portfolio,
    }));
  }

  async function saveMaterials(): Promise<string[]> {
    const send = () => {
      const body = new FormData();
      body.set("linkedin", materials.linkedin);
      body.set("github", materials.github);
      body.set("portfolio", materials.portfolio);
      if (materials.file && !materials.fileUploaded) {
        body.set("resume", materials.file);
      } else if (materials.resumeId) {
        body.set("resumeId", materials.resumeId);
      }
      return request("/api/booking/draft/materials", body);
    };

    let data;
    try {
      data = await send();
    } catch (err) {
      // Rascunho expirado ou descartado em outro aparelho: recria e tenta de novo.
      if (!(err instanceof RequestError) || err.status !== 401) throw err;
      tokenRef.current = null;
      await saveDraft();
      data = await send();
    }
    setMaterials((prev) => ({
      ...prev,
      fileUploaded: Boolean(prev.file),
      resumeId: data.materials?.resumeId ?? prev.resumeId,
    }));
    return data.missing ?? [];
  }

  /** Leva à etapa que resolve o problema, com a explicação do servidor. */
  function handleFailure(err: unknown) {
    const code = err instanceof RequestError ? err.code : undefined;
    setStepError(
      err instanceof Error ? err.message : "Erro ao enviar solicitação",
    );
    if (code === "slot_taken") {
      dispatch({
        type: "SET_FREE_SLOT",
        slotId: "",
        sessionDate: "",
        startTime: "",
        dayName: "",
      });
      goToStep(stepIndex("datetime"));
      reloadSchedule();
    } else if (code === "materials" || code === "extras") {
      // Sem a etapa na tela, o tema mudou no painel: recarrega a configuração.
      if (steps.includes(code)) goToStep(stepIndex(code));
      else reloadSchedule();
    }
  }

  async function runSaving(action: () => Promise<void>) {
    setSaving(true);
    setStepError("");
    try {
      await action();
    } catch (err) {
      handleFailure(err);
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmit() {
    dispatch({ type: "SET_STATUS", status: "loading" });
    setStepError("");

    try {
      // As respostas podem ter mudado depois de "Alterar" na revisão.
      await saveDraft();
      await request("/api/booking");
      tokenRef.current = null;
      dispatch({ type: "SET_STATUS", status: "success" });
      void clearLocalBookingDraft();
      void trackPageEvent("click", "booking_submit", "/");
    } catch (err) {
      dispatch({ type: "SET_STATUS", status: "idle" });
      handleFailure(err);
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
        onReset={() => {
          // O horário recém-reservado não pode ser oferecido de novo.
          reloadSchedule();
          setShowAllTopics(false);
          setMaterials(EMPTY_MATERIALS);
          setHoldUntil(null);
          dispatch({ type: "RESET" });
        }}
      />
    );
  }

  if (localDraft) {
    return (
      <div className="flex flex-col gap-5">
        <StepHeading
          title="Continuar de onde parou?"
          description={`Você começou a solicitar ${localDraft.state.topicName ? `"${localDraft.state.topicName}"` : "uma mentoria"} e ainda não enviou.`}
          elo="prancheta"
        />
        <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-end">
          <Button
            type="button"
            onClick={() => continueLocalDraft(localDraft)}
            className="min-h-12 rounded-xl text-base font-semibold sm:px-8"
          >
            Continuar
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => discardLocalDraft(localDraft)}
            className="min-h-12"
          >
            Começar de novo
          </Button>
        </div>
      </div>
    );
  }

  if (restoring) {
    return (
      <div
        role="status"
        className="flex min-h-40 items-center justify-center gap-2 text-sm text-muted-foreground"
      >
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        Abrindo seu rascunho...
      </div>
    );
  }

  if (savedMissing) {
    return (
      <BookingSaved
        missing={savedMissing}
        holdLabel={formatHold(holdUntil)}
        onContinue={() => setSavedMissing(null)}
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
      loading={saving}
      onNext={() => {
        if (state.mentoringType === "paid") {
          goNext();
          return;
        }
        void runSaving(async () => {
          await saveDraft();
          goNext();
        });
      }}
      onBack={goBack}
    />
  );

  // Gratuita: Foco → Tema → (Mentor) → Seu momento → Data e horário → Seus dados → (Materiais) → (Contexto) → Confirmação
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
                  className="min-h-11 shrink-0 font-bold text-primary underline decoration-2 underline-offset-4"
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
            onRetry={reloadSchedule}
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
      case "extras":
        return (
          <ExtrasStep
            extras={topicExtras}
            values={state.topicContext}
            draftToken={tokenRef.current}
            loading={saving}
            onChange={(patch) =>
              dispatch({ type: "SET_TOPIC_CONTEXT", topicContext: patch })
            }
            onNext={() =>
              void runSaving(async () => {
                await saveDraft();
                goNext();
              })
            }
            onBack={goBack}
          />
        );
      case "materials":
        return (
          <MaterialsStep
            materials={materials}
            savedResumes={savedResumes}
            holdLabel={formatHold(holdUntil)}
            loading={saving}
            onChange={(patch) =>
              setMaterials((prev) => ({ ...prev, ...patch }))
            }
            onNext={() =>
              void runSaving(async () => {
                await saveMaterials();
                goNext();
              })
            }
            onBack={goBack}
            onSaveForLater={() =>
              void runSaving(async () => {
                setSavedMissing(await saveMaterials());
              })
            }
          />
        );
      case "review":
        return (
          <ReviewStep
            state={state}
            materialsLabel={[
              materials.resumeName || "Currículo",
              "LinkedIn",
              materials.github.trim() && "GitHub",
              materials.portfolio.trim() && "Portfólio",
            ]
              .filter(Boolean)
              .join(", ")}
            topicExtras={topicExtras}
            onGoToStep={goToStep}
            onSubmit={handleSubmit}
            stepIndexes={{
              topic: stepIndex("topic"),
              mentor: needsMentor ? stepIndex("mentor") : undefined,
              stage: stepIndex("stage"),
              datetime: stepIndex("datetime"),
              contact: stepIndex("contact"),
              materials: topicRequiresMaterials ? stepIndex("materials") : undefined,
              extras: topicExtras.length > 0 ? stepIndex("extras") : undefined,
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
      <div className="flex flex-col gap-4">
        {stepError && (
          <p
            role="alert"
            className="rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            {stepError}
          </p>
        )}
        {renderStep()}
      </div>
    </BookingStepper>
  );
}
