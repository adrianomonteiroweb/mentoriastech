import { EVENT_STATUS_LABELS } from "@/lib/groups/event-status"
import { GROUP_LANGUAGE_CODES } from "@/lib/groups/options"
import { PLACE_CITY } from "@/lib/groups/place-format"
import { SITE_URL } from "@/lib/site"
import { getPublicPostDailyLimit } from "@/lib/utils/public-post"

type Json = Record<string, unknown>

const ref = (name: string) => ({ $ref: `#/components/schemas/${name}` })
const nullableRef = (name: string) => ({ anyOf: [ref(name), { type: "null" }] })
const list = (name: string) => ({ type: "array", items: ref(name) })
const uuid = (description?: string) => ({ type: "string", format: "uuid", ...(description && { description }) })
const text = (minLength: number, maxLength: number, description: string) => ({
  type: "string", minLength, maxLength, description,
})
const integer = (minimum: number, maximum: number, description: string) => ({
  type: "integer", minimum, maximum, description,
})
const dateTime = { type: "string", format: "date-time" }

const groupFields = {
  name: text(3, 80, "Nome do grupo."),
  description: text(10, 2000, "Apresentação do grupo. Não aceita links."),
  max_members: integer(1, 1000, "Máximo de vagas."),
  language: { type: ["string", "null"], enum: [...GROUP_LANGUAGE_CODES, null], description: "Idioma do grupo." },
  status: {
    type: "string",
    enum: ["draft", "open", "closed", "archived"],
    description: "open recebe pedidos; closed aparece no site sem receber; draft e archived não aparecem.",
  },
}

const eventFields = {
  title: text(3, 120, "Tema do evento. Não aceita links."),
  description: { type: ["string", "null"], maxLength: 2000, description: "Não aceita links." },
  format: { type: "string", enum: ["online", "in_person"], description: `in_person é sempre em ${PLACE_CITY}.` },
  date: { type: "string", format: "date", description: "AAAA-MM-DD, no horário de Fortaleza." },
  time: { type: "string", pattern: "^([01]\\d|2[0-3]):[0-5]\\d$", description: "HH:MM, no horário de Fortaleza." },
  duration_minutes: integer(15, 480, "Duração. O evento precisa terminar no mesmo dia."),
  min_participants: integer(1, 1000, "Check-ins necessários para o evento ser confirmado."),
  max_participants: integer(1, 1000, "Vagas. Não pode ser menor que min_participants."),
  place_id: {
    type: ["string", "null"],
    format: "uuid",
    description: "Só para in_person: um id de GET /group-places. null deixa o local a definir, e o check-in não abre.",
  },
}

const body = (schema: string, example: Json) => ({
  required: true,
  content: { "application/json": { schema: ref(schema), example } },
})

const ok = (description: string, data: Json) => ({
  description,
  content: { "application/json": { schema: { type: "object", required: ["data"], properties: { data } } } },
})

const ERRORS = {
  400: "Dados inválidos, ou campo que a API não aceita.",
  404: "Não encontrado.",
  409: "A situação atual não permite a ação.",
  413: "Corpo maior que 32 KB.",
  429: "Limite diário de gravações deste IP atingido.",
  500: "Erro interno.",
}

const errors = (...codes: (keyof typeof ERRORS)[]) =>
  Object.fromEntries(
    codes.map((code) => [
      String(code),
      { description: ERRORS[code], content: { "application/json": { schema: ref("Error") } } },
    ]),
  )

const pathId = (description: string, schema: Json = uuid()) => ({
  name: "id", in: "path", required: true, description, schema,
})
const groupId = pathId("Id ou slug do grupo.", { type: "string" })
const eventId = pathId("Id do evento.")

const updated = {
  type: "object",
  properties: { id: uuid(), updated: { type: "array", items: { type: "string" }, description: "Campos enviados." } },
}
const checkInResult = {
  type: "object",
  properties: { id: uuid(), check_in: { type: "string", enum: ["open", "close"] } },
}

export const API_EXAMPLES = {
  createGroup: {
    name: "Inglês para viagens",
    description: "Conversação em inglês para quem vai viajar.",
    language: "en",
    max_members: 20,
    status: "draft",
  },
  updateGroup: { status: "open" },
  createEvent: {
    group_id: "11111111-1111-4111-8111-111111111111",
    title: "Viagens e aeroportos",
    format: "in_person",
    place_id: "22222222-2222-4222-8222-222222222222",
    date: "2027-01-06",
    time: "19:00",
    duration_minutes: 60,
    min_participants: 3,
    max_participants: 10,
    repeat_weeks: 4,
  },
  updateEvent: { time: "20:00" },
  cancelEvent: { reason: "Feriado na cidade" },
}

/** Como usar a API pública de grupos, em OpenAPI 3.1. Servido em GET /api/public/docs. */
export function buildPublicApiDocs() {
  return {
    openapi: "3.1.0",
    info: {
      title: "API pública de grupos de idiomas da MentoriasTech",
      version: "1.0.0",
      description: [
        "Gerencia grupos de conversação e seus eventos. Não exige token.",
        "Envie JSON com Content-Type: application/json. O sucesso vem em `data`; o erro, em `error`, com uma frase em português.",
        `Gravações: corpo de até 32 KB e até ${getPublicPostDailyLimit()} por IP em 24 horas. Todas ficam registradas.`,
        "Campos desconhecidos são recusados. Na edição, envie só o que quer mudar.",
        "A API nunca devolve dados de membros, convite do WhatsApp ou link da reunião. Também não exclui, não aprova pedidos, não cadastra locais e não faz check-in por alguém: isso é feito no painel.",
        "Fluxo comum: 1) GET /groups para obter o id do grupo; 2) no presencial, GET /group-places para escolher o local; 3) POST /group-events. O evento nasce como pending. O check-in abre 24 horas antes e encerra 1 hora antes. Com min_participants check-ins, ele fica confirmed; sem o mínimo, ou sem local, é cancelado no encerramento.",
      ].join("\n\n"),
    },
    servers: [{ url: `${SITE_URL}/api/public` }],
    security: [],
    tags: [{ name: "Grupos" }, { name: "Eventos" }, { name: "Locais" }],
    paths: {
      "/groups": {
        get: {
          tags: ["Grupos"],
          operationId: "listGroups",
          summary: "Lista os grupos abertos e fechados",
          responses: { 200: ok("Grupos.", list("Group")), ...errors(500) },
        },
        post: {
          tags: ["Grupos"],
          operationId: "createGroup",
          summary: "Cria um grupo",
          description: "Sem status, nasce como draft e não aparece nas consultas até ser aberto. Guarde o id.",
          requestBody: body("GroupCreate", API_EXAMPLES.createGroup),
          responses: {
            201: ok("Grupo criado.", {
              type: "object",
              properties: { id: uuid(), slug: { type: "string" }, status: groupFields.status },
            }),
            ...errors(400, 413, 429, 500),
          },
        },
      },
      "/groups/{id}": {
        parameters: [groupId],
        get: {
          tags: ["Grupos"],
          operationId: "getGroup",
          summary: "Consulta um grupo aberto ou fechado",
          responses: { 200: ok("Grupo.", ref("Group")), ...errors(404, 500) },
        },
        patch: {
          tags: ["Grupos"],
          operationId: "updateGroup",
          summary: "Edita, abre, fecha ou arquiva um grupo",
          requestBody: body("GroupUpdate", API_EXAMPLES.updateGroup),
          responses: { 200: ok("Grupo atualizado.", updated), ...errors(400, 404, 409, 413, 429, 500) },
        },
      },
      "/group-places": {
        get: {
          tags: ["Locais"],
          operationId: "listGroupPlaces",
          summary: "Lista os locais disponíveis para eventos presenciais",
          responses: { 200: ok("Locais.", list("Place")), ...errors(500) },
        },
      },
      "/group-events": {
        get: {
          tags: ["Eventos"],
          operationId: "listGroupEvents",
          summary: "Lista até 100 eventos que ainda não terminaram, do mais próximo ao mais distante",
          parameters: [
            { name: "group_id", in: "query", description: "Id ou slug do grupo.", schema: { type: "string" } },
            { name: "status", in: "query", schema: { type: "string", enum: Object.keys(EVENT_STATUS_LABELS) } },
          ],
          responses: { 200: ok("Eventos.", list("Event")), ...errors(400, 404, 500) },
        },
        post: {
          tags: ["Eventos"],
          operationId: "createGroupEvents",
          summary: "Cria um evento e, se quiser, as repetições semanais",
          description:
            "Precisa começar daqui a mais de 1 hora. Cada repetição é um evento independente, e as que caem em feriado são puladas.",
          requestBody: body("EventCreate", API_EXAMPLES.createEvent),
          responses: {
            201: ok("Eventos criados.", {
              type: "object",
              properties: {
                ids: { type: "array", items: uuid() },
                skipped_holidays: { type: "array", items: { type: "string", format: "date" } },
              },
            }),
            ...errors(400, 404, 409, 413, 429, 500),
          },
        },
      },
      "/group-events/{id}": {
        parameters: [eventId],
        get: {
          tags: ["Eventos"],
          operationId: "getGroupEvent",
          summary: "Consulta um evento",
          responses: { 200: ok("Evento.", ref("Event")), ...errors(404, 500) },
        },
        patch: {
          tags: ["Eventos"],
          operationId: "updateGroupEvent",
          summary: "Edita um evento",
          description:
            "Mudar data, horário ou modalidade zera os check-ins. Trocar o local os mantém. Quem fez check-in é avisado por e-mail. Depois do encerramento, só textos e local mudam.",
          requestBody: body("EventUpdate", API_EXAMPLES.updateEvent),
          responses: { 200: ok("Evento atualizado.", updated), ...errors(400, 404, 409, 413, 429, 500) },
        },
      },
      "/group-events/{id}/check-in/open": {
        parameters: [eventId],
        post: {
          tags: ["Eventos"],
          operationId: "openGroupEventCheckIn",
          summary: "Abre o check-in agora, sem esperar as 24 horas",
          description: "Não recebe corpo. No presencial, o local precisa estar definido.",
          responses: { 200: ok("Check-in aberto.", checkInResult), ...errors(404, 409, 429, 500) },
        },
      },
      "/group-events/{id}/check-in/close": {
        parameters: [eventId],
        post: {
          tags: ["Eventos"],
          operationId: "closeGroupEventCheckIn",
          summary: "Encerra o check-in agora",
          description:
            "Não recebe corpo e não pode ser desfeito. Com o mínimo, confirma o evento; sem o mínimo, cancela. Quem fez check-in recebe um e-mail.",
          responses: { 200: ok("Check-in encerrado.", checkInResult), ...errors(404, 409, 429, 500) },
        },
      },
      "/group-events/{id}/cancel": {
        parameters: [eventId],
        post: {
          tags: ["Eventos"],
          operationId: "cancelGroupEvent",
          summary: "Cancela um evento",
          description: "Não pode ser desfeito. O motivo aparece no site e no e-mail para quem fez check-in.",
          requestBody: body("EventCancel", API_EXAMPLES.cancelEvent),
          responses: {
            200: ok("Evento cancelado.", {
              type: "object",
              properties: { id: uuid(), status: { type: "string", const: "cancelled" } },
            }),
            ...errors(400, 404, 409, 413, 429, 500),
          },
        },
      },
    },
    components: {
      schemas: {
        Error: { type: "object", required: ["error"], properties: { error: { type: "string" } } },
        GroupCreate: {
          type: "object",
          additionalProperties: false,
          required: ["name", "description", "max_members"],
          properties: {
            ...groupFields,
            language: { ...groupFields.language, default: null },
            status: { ...groupFields.status, default: "draft" },
          },
        },
        GroupUpdate: { type: "object", additionalProperties: false, properties: groupFields },
        EventCreate: {
          type: "object",
          additionalProperties: false,
          required: ["group_id", "title", "format", "date", "time", "max_participants"],
          properties: {
            group_id: uuid("Id do grupo. Aqui o slug não vale."),
            ...eventFields,
            duration_minutes: { ...eventFields.duration_minutes, default: 60 },
            min_participants: { ...eventFields.min_participants, default: 3 },
            repeat_weeks: { ...integer(1, 12, "Semanas seguidas. 1 cria um só evento."), default: 1 },
          },
        },
        EventUpdate: { type: "object", additionalProperties: false, properties: eventFields },
        EventCancel: {
          type: "object",
          additionalProperties: false,
          required: ["reason"],
          properties: { reason: text(3, 200, "Motivo público. Não aceita links.") },
        },
        Group: {
          type: "object",
          properties: {
            id: uuid(),
            slug: { type: "string" },
            name: { type: "string" },
            language: groupFields.language,
            description: { type: "string" },
            status: { type: "string", enum: ["open", "closed"] },
            accepts_requests: { type: "boolean", description: "Aberto e com vaga." },
            detail: { type: "string", description: "Vagas livres ou motivo de estar fechado." },
            max_members: { type: "integer" },
            member_count: { type: "integer" },
            url: { type: "string", format: "uri" },
          },
        },
        Place: {
          type: "object",
          properties: {
            id: uuid(),
            name: { type: "string" },
            meeting_point: { type: ["string", "null"], description: "Onde encontrar o grupo dentro do lugar." },
            address: { type: "string" },
            neighborhood: { type: "string" },
            city: { type: "string", const: PLACE_CITY },
            map_url: { type: "string", format: "uri" },
          },
        },
        Event: {
          type: "object",
          properties: {
            id: uuid(),
            group_id: uuid(),
            title: { type: "string" },
            description: { type: ["string", "null"] },
            format: eventFields.format,
            city: { type: ["string", "null"] },
            place: { ...nullableRef("Place"), description: "null no online ou com o local a definir." },
            starts_at: dateTime,
            duration_minutes: { type: "integer" },
            min_participants: { type: "integer" },
            max_participants: { type: "integer" },
            checkin_count: { type: "integer" },
            checkin_opens_at: dateTime,
            checkin_closes_at: dateTime,
            checkin: { type: "string", enum: ["not_open", "open", "closed"] },
            status: {
              type: "string",
              enum: Object.keys(EVENT_STATUS_LABELS),
              description: Object.entries(EVENT_STATUS_LABELS).map(([key, label]) => `${key}: ${label}`).join("; "),
            },
            status_label: { type: "string" },
            detail: { type: "string", description: "Explica a situação, como \"faltam 2 check-ins\"." },
            url: { type: "string", format: "uri", description: "Página do evento, onde o membro faz check-in." },
          },
        },
      },
    },
  }
}
