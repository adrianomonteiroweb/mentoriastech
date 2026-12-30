import { normalizeTopicName } from "@/lib/booking/topic-groups"
import type { TopicExtra } from "@/lib/booking/topic-extras"

/**
 * Carga inicial dos temas gratuitos: 8, sendo 4 por frente de atuação.
 *
 * No dia a dia o admin cria e edita os temas no painel, e o banco é a fonte do que
 * aparece no site. Este arquivo alimenta o seed, scripts/apply-topics-2026.ts e o
 * wizard quando /api/topics falha, além de identificar (pelo nome) os temas com
 * ícone próprio e os sugeridos a quem chega perdido.
 */

export type TopicTrack = "carreira" | "tecnico"

export interface CatalogTopic {
  slug: string
  name: string
  description: string
  track: TopicTrack
  /** Exibe a etapa padrão de currículo e links; default true */
  requiresMaterials?: boolean
  /** Campos extras configurados pelo admin para esta solicitação */
  extras?: TopicExtra[]
}

export const TOPIC_CATALOG: readonly CatalogTopic[] = [
  {
    slug: "transicao-de-carreira",
    name: "Transição de Carreira e Direcionamento",
    description:
      "Se você está vindo de outra área ou quer entender qual caminho faz sentido em tech, vamos olhar para a sua história, mapear possibilidades e montar um plano de estudos possível para a sua realidade.",
    track: "carreira",
  },
  {
    slug: "curriculo-linkedin-portfolio",
    name: "Currículo, LinkedIn e Portfólio",
    description:
      "Vamos deixar seu currículo mais claro e preparado para filtros ATS, ajustar seu LinkedIn para comunicar o que você sabe fazer e organizar seus projetos no GitHub com propósito.",
    track: "carreira",
  },
  {
    slug: "processos-seletivos",
    name: "Preparação para Processos Seletivos",
    description:
      "Um espaço seguro para treinar entrevistas comportamentais e de fit cultural, entender como falar com recrutadores e ganhar confiança sobre como funciona a rotina em times ágeis.",
    track: "carreira",
  },
  {
    slug: "sos-sobrecarga",
    name: "SOS: Sobrecarga e Organização",
    description:
      "Quando tudo parece urgente, confuso ou pesado demais, a gente respira, coloca as ideias na mesa e separa o que importa agora do que pode esperar.",
    track: "carreira",
  },
  {
    slug: "programacao-do-zero",
    name: "Programação do Zero e Fundamentos",
    description:
      "Se você está dando os primeiros passos, travou nas dúvidas de algum curso ou quer usar lógica e programação na sua área atual, vamos construir uma base simples e consistente.",
    track: "tecnico",
    requiresMaterials: false,
  },
  {
    slug: "desenvolvimento-web",
    name: "Desenvolvimento Web na Prática",
    description:
      "Para tirar dúvidas reais de front-end, back-end ou estrutura de aplicações web e destravar aquilo que está segurando o seu avanço no código.",
    track: "tecnico",
    requiresMaterials: false,
  },
  {
    slug: "desenvolvimento-com-ia",
    name: "Desenvolvimento com IA",
    description:
      "Veja como usar ferramentas de IA (como Claude e Codex) de forma prática para acelerar leitura de código, prototipagem e produtividade sem perder o controle do que você está construindo.",
    track: "tecnico",
    requiresMaterials: false,
  },
  {
    slug: "ingles-tech",
    name: "Inglês para Times Tech (Iniciante)",
    description:
      "Pratique sem medo o vocabulário essencial, simule uma daily e dê os primeiros passos para se comunicar melhor no dia a dia de tecnologia.",
    track: "tecnico",
    requiresMaterials: false,
    extras: [
      {
        id: "level",
        label: "Nível de inglês",
        type: "select",
        required: true,
        options: ["Iniciante", "Básico", "Intermediário", "Avançado"],
      },
      {
        id: "difficulty",
        label: "Principal dificuldade",
        type: "select",
        required: true,
        options: [
          "Fala (speaking)",
          "Escuta (listening)",
          "Leitura (reading)",
          "Escrita (writing)",
          "Vocabulário técnico",
        ],
      },
    ],
  },
]

export const TRACK_LABELS: Record<TopicTrack, { title: string; description: string }> = {
  carreira: {
    title: "Carreira e posicionamento",
    description: "Transição, currículo, entrevistas e organização",
  },
  tecnico: {
    title: "Técnico e prático",
    description: "Programação, web, IA no código e inglês tech",
  },
}

/** Pergunta 1 da triagem. */
export const FOCUS_OPTIONS = [
  {
    value: "carreira",
    title: "Carreira, currículo e entrevistas",
    description: "Estou migrando de área ou buscando clareza profissional.",
  },
  {
    value: "tecnico",
    title: "Programação, web, IA ou inglês tech",
    description: "Quero aprender, tirar dúvidas de código ou praticar.",
  },
  {
    value: "travado",
    title: "Não sei por onde começar",
    description: "Estou travado, sobrecarregado ou perdido.",
  },
] as const

export type FocusValue = "" | (typeof FOCUS_OPTIONS)[number]["value"]

/** Pergunta 3 da triagem. Os valores são gravados em bookings.mentee_stage. */
export const STAGE_OPTIONS = [
  { value: "iniciante", label: "Iniciante absoluto" },
  { value: "transicao", label: "Em transição ou estudando" },
  { value: "buscando", label: "Buscando oportunidade ou em processo seletivo" },
  { value: "atuando", label: "Já atuo na área e quero evoluir em um ponto específico" },
] as const

export type StageValue = "" | (typeof STAGE_OPTIONS)[number]["value"]

export const STAGE_VALUES = ["iniciante", "transicao", "buscando", "atuando"] as const

export const MENTEE_GOAL_MAX_LENGTH = 200

export function getStageLabel(value: string | null | undefined): string | null {
  return STAGE_OPTIONS.find((option) => option.value === value)?.label ?? null
}

/** Quem chega perdido vê o SOS primeiro e uma porta de entrada de cada frente. */
const LOST_SLUGS = ["sos-sobrecarga", "transicao-de-carreira", "programacao-do-zero"]

const CATALOG_BY_KEY = new Map(
  TOPIC_CATALOG.map((topic) => [normalizeTopicName(topic.name), topic]),
)

export function findCatalogTopic(name: string): CatalogTopic | null {
  return CATALOG_BY_KEY.get(normalizeTopicName(name)) ?? null
}

export function findCatalogTopicBySlug(slug: string | null | undefined): CatalogTopic | null {
  return TOPIC_CATALOG.find((topic) => topic.slug === slug) ?? null
}

/** Frente do tema: a definida pelo admin ou, sem ela, a do catálogo inicial. */
export function getTopicTrack(topic: {
  name: string
  track?: TopicTrack | null
}): TopicTrack | null {
  return topic.track ?? findCatalogTopic(topic.name)?.track ?? null
}

/**
 * Temas da rota escolhida na pergunta 1, na ordem recebida. Sem nenhum tema na
 * rota, devolve todos para o visitante nunca ficar sem opção.
 */
export function getTopicsForFocus<T extends { name: string; track?: TopicTrack | null }>(
  focus: FocusValue,
  topics: T[],
): T[] {
  if (!focus) return topics

  const matches =
    focus === "travado"
      ? LOST_SLUGS.flatMap((slug) =>
          topics.filter((topic) => findCatalogTopic(topic.name)?.slug === slug),
        )
      : topics.filter((topic) => getTopicTrack(topic) === focus)
  return matches.length > 0 ? matches : topics
}

/** Tema pré-marcado como sugestão. Só há sugestão para quem chega perdido. */
export function getSuggestedTopicSlug(focus: FocusValue): string | null {
  return focus === "travado" ? LOST_SLUGS[0] : null
}
