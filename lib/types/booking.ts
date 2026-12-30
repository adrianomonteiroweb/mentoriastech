import type { FocusValue, StageValue, TopicTrack } from "@/lib/booking/topic-catalog";
import type { TopicMentorOption } from "@/lib/booking/topic-groups";

// Estado unificado do stepper de booking
export interface UnifiedBookingState {
  step: number;
  direction: "forward" | "backward";
  mentoringType: "free" | "paid" | "private";
  // Triagem
  focus: FocusValue;
  menteeStage: StageValue;
  menteeGoal: string;
  topicContext: Record<string, string>;
  topicId: string;
  topicName: string;
  mentorId: string;
  mentorName: string;
  slotId: string;
  sessionDate: string;
  startTime: string;
  dayName: string;
  customDate: string;
  customTime: string;
  // Contact
  name: string;
  email: string;
  whatsapp: string;
  document: string; // CPF opcional (mentoria paga / Pagar.me)
  notes: string;
  isReturningMentee: boolean;
  originCategory: OriginCategoryValue;
  originDescription: string;
  // Auth
  isAuthenticated: boolean;
  menteeId: string | null;
  // UI
  status: "idle" | "loading" | "success" | "error";
  errorMsg: string;
}

export type BookingAction =
  | { type: "SET_STEP"; step: number; direction: "forward" | "backward" }
  | {
      type: "SET_MENTORING_TYPE";
      mentoringType: UnifiedBookingState["mentoringType"];
    }
  | { type: "SET_FOCUS"; focus: FocusValue }
  | { type: "SET_STAGE"; menteeStage: StageValue }
  | { type: "SET_GOAL"; menteeGoal: string }
  | { type: "SET_TOPIC"; topicId: string; topicName: string }
  | { type: "SET_MENTOR"; mentorId: string; mentorName: string }
  | {
      type: "SET_FREE_SLOT";
      slotId: string;
      sessionDate: string;
      startTime: string;
      dayName: string;
    }
  | { type: "SET_CUSTOM_DATE"; customDate: string }
  | { type: "SET_CUSTOM_TIME"; customTime: string }
  | { type: "SET_CONTACT"; name: string; email: string; whatsapp: string }
  | { type: "SET_DOCUMENT"; document: string }
  | { type: "SET_NOTES"; notes: string }
  | { type: "SET_TOPIC_CONTEXT"; topicContext: Record<string, string> }
  | { type: "SET_RETURNING_MENTEE"; isReturningMentee: boolean }
  | {
      type: "SET_ORIGIN";
      originCategory: OriginCategoryValue;
      originDescription: string;
    }
  | {
      type: "SET_AUTH";
      isAuthenticated: boolean;
      menteeId: string | null;
      name: string;
      email: string;
      whatsapp: string;
    }
  | {
      type: "SET_STATUS";
      status: UnifiedBookingState["status"];
      errorMsg?: string;
    }
  | { type: "RESTORE"; state: UnifiedBookingState }
  | { type: "RESET" };

export const ORIGIN_OPTIONS = [
  { value: "linkedin", label: "LinkedIn" },
  { value: "google", label: "Pesquisa no Google" },
  { value: "ia", label: "IA (ChatGPT, Gemini, etc.)" },
  { value: "indicacao", label: "Indicação" },
  { value: "palestra", label: "Palestra" },
  { value: "instagram", label: "Instagram" },
  { value: "evento", label: "Evento" },
] as const;

export type OriginCategoryValue = "" | (typeof ORIGIN_OPTIONS)[number]["value"];

export const initialBookingState: UnifiedBookingState = {
  step: 0,
  direction: "forward",
  mentoringType: "free",
  focus: "",
  menteeStage: "",
  menteeGoal: "",
  topicContext: {},
  topicId: "",
  topicName: "",
  mentorId: "",
  mentorName: "",
  slotId: "",
  sessionDate: "",
  startTime: "",
  dayName: "",
  customDate: "",
  customTime: "",
  name: "",
  email: "",
  whatsapp: "",
  document: "",
  notes: "",
  isReturningMentee: false,
  originCategory: "",
  originDescription: "",
  isAuthenticated: false,
  menteeId: null,
  status: "idle",
  errorMsg: "",
};

const EMPTY_SLOT = {
  slotId: "",
  sessionDate: "",
  startTime: "",
  dayName: "",
} as const;

export function bookingReducer(
  state: UnifiedBookingState,
  action: BookingAction,
): UnifiedBookingState {
  switch (action.type) {
    case "SET_STEP":
      return { ...state, step: action.step, direction: action.direction };
    case "SET_MENTORING_TYPE":
      return {
        ...state,
        mentoringType: action.mentoringType,
        topicId: "",
        topicName: "",
        mentorId: "",
        mentorName: "",
        slotId: "",
        sessionDate: "",
        startTime: "",
        dayName: "",
        customDate: "",
        customTime: "",
      };
    case "SET_FOCUS":
      // Outra rota mostra outros temas: a escolha anterior deixa de valer.
      return {
        ...state,
        focus: action.focus,
        mentoringType: "free",
        topicId: "",
        topicName: "",
        mentorId: "",
        mentorName: "",
        ...EMPTY_SLOT,
      };
    case "SET_STAGE":
      return { ...state, menteeStage: action.menteeStage };
    case "SET_GOAL":
      return { ...state, menteeGoal: action.menteeGoal };
    case "SET_TOPIC":
      // Trocar de tema invalida o mentor, horário e respostas de extras antes.
      return {
        ...state,
        topicId: action.topicId,
        topicName: action.topicName,
        mentorId: "",
        mentorName: "",
        topicContext: {},
        ...EMPTY_SLOT,
      };
    case "SET_MENTOR":
      // Cada mentor tem sua própria agenda: trocar de mentor limpa o horário.
      if (action.mentorId === state.mentorId) {
        return { ...state, mentorName: action.mentorName };
      }
      return {
        ...state,
        mentorId: action.mentorId,
        mentorName: action.mentorName,
        ...EMPTY_SLOT,
      };
    case "SET_FREE_SLOT":
      return {
        ...state,
        slotId: action.slotId,
        sessionDate: action.sessionDate,
        startTime: action.startTime,
        dayName: action.dayName,
      };
    case "SET_CUSTOM_DATE":
      return { ...state, customDate: action.customDate };
    case "SET_CUSTOM_TIME":
      return { ...state, customTime: action.customTime };
    case "SET_CONTACT":
      return {
        ...state,
        name: action.name,
        email: action.email,
        whatsapp: action.whatsapp,
      };
    case "SET_DOCUMENT":
      return { ...state, document: action.document };
    case "SET_NOTES":
      return { ...state, notes: action.notes };
    case "SET_TOPIC_CONTEXT":
      return {
        ...state,
        topicContext: { ...state.topicContext, ...action.topicContext },
      };
    case "SET_RETURNING_MENTEE":
      return {
        ...state,
        isReturningMentee: action.isReturningMentee,
        originCategory: action.isReturningMentee ? "" : state.originCategory,
        originDescription: action.isReturningMentee
          ? ""
          : state.originDescription,
      };
    case "SET_ORIGIN":
      return {
        ...state,
        originCategory: action.originCategory,
        originDescription: action.originDescription,
      };
    case "SET_AUTH":
      return {
        ...state,
        isAuthenticated: action.isAuthenticated,
        menteeId: action.menteeId,
        name: action.name,
        email: action.email,
        whatsapp: action.whatsapp,
      };
    case "SET_STATUS":
      return {
        ...state,
        status: action.status,
        errorMsg: action.errorMsg || "",
      };
    case "RESTORE":
      return {
        ...action.state,
        isAuthenticated: state.isAuthenticated,
        menteeId: state.menteeId,
        direction: "forward",
        status: "idle",
        errorMsg: "",
      };
    case "RESET":
      return initialBookingState;
    default:
      return state;
  }
}

// Interfaces para dados da API
export interface ScheduleSlot {
  id: string;
  slotId: string;
  dayOfWeek: number;
  dayName: string;
  startTime: string;
  slotType: string;
  date: string;
  bookings: { id: string }[];
  isAvailable: boolean;
  /** Mentor dono do slot (incluído por /api/schedule) */
  mentorId?: string;
}

export interface TopicItem {
  id: string;
  name: string;
  category: "free" | "paid";
  description: string | null;
  /** Gratuitas: frente de atuação */
  track?: TopicTrack | null;
  /** For paid items: price in cents */
  amountCents?: number;
  /** For paid items: currency code (e.g. "BRL") */
  currency?: string;
  /** For paid items: the paid_mentorship id */
  paidMentorshipId?: string;
  /** For paid items: image url */
  imageUrl?: string | null;
  /** Mentor dono do item (pagas: mentor da mentoria paga) */
  mentorId?: string | null;
  /** Gratuitas agrupadas por nome: mentores que oferecem este tema */
  mentorOptions?: TopicMentorOption[];
}

// Steps config — lista de chaves derivada do tipo e da necessidade de
// escolher mentor (só quando o tema tem mais de um mentor).
export type BookingStepKey =
  | "focus"
  | "topic"
  | "mentor"
  | "stage"
  | "datetime"
  | "contact"
  | "materials"
  | "extras"
  | "review"
  | "payment";

export interface StepOptions {
  mentoringType?: UnifiedBookingState["mentoringType"];
  needsMentor?: boolean;
  /** Exibe a etapa padrão de currículo e links; default true */
  requiresMaterials?: boolean;
  /** Exibe a etapa de campos extras configurados pelo admin */
  hasExtras?: boolean;
}

export function getSteps({
  mentoringType = "free",
  needsMentor = false,
  requiresMaterials = true,
  hasExtras = false,
}: StepOptions = {}): BookingStepKey[] {
  if (mentoringType === "paid") {
    return ["focus", "topic", "datetime", "contact", "payment"];
  }
  return [
    "focus",
    "topic",
    ...(needsMentor ? (["mentor"] as const) : []),
    "stage",
    "datetime",
    "contact",
    ...(requiresMaterials ? (["materials"] as const) : []),
    ...(hasExtras ? (["extras"] as const) : []),
    "review",
  ];
}

const STEP_LABEL_BY_KEY: Record<BookingStepKey, string> = {
  focus: "Foco",
  topic: "Tema",
  mentor: "Mentor",
  stage: "Seu momento",
  datetime: "Data e horário",
  contact: "Seus dados",
  materials: "Materiais",
  extras: "Contexto",
  review: "Confirmação",
  payment: "Pagamento",
};

export function getStepLabels(options: StepOptions = {}): string[] {
  return getSteps(options).map((key) => STEP_LABEL_BY_KEY[key]);
}
