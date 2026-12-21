// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

const h = vi.hoisted(() => ({ viewer: vi.fn(), session: vi.fn(), booking: vi.fn() }))

vi.mock("@/lib/db", async () => ({
  ...(await import("@/lib/db/schema")),
  db: (await import("../helpers/fake-db")).fake.db,
}))
vi.mock("@/lib/utils/auth", () => ({
  AuthError: class extends Error {
    constructor(
      message: string,
      readonly status: number,
    ) {
      super(message)
    }
  },
  requireMentorAccess: h.viewer,
}))
vi.mock("@/lib/utils/mentee-access", () => ({ getMenteeAccessSession: h.session }))
vi.mock("@/lib/db/mentee-bookings", () => ({ getMenteeBookingByIdForEmail: h.booking }))

import { POST as notePOST } from "@/app/api/admin/bookings/[id]/notes/route"
import {
  DELETE as noteDELETE,
  PUT as notePUT,
} from "@/app/api/admin/bookings/[id]/notes/[noteId]/route"
import {
  GET as settingsGET,
  PUT as settingsPUT,
} from "@/app/api/admin/mentor-settings/route"
import { GET as menteeTasksGET } from "@/app/api/minhas-mentorias/bookings/[bookingId]/tasks/route"
import { PUT as menteeTaskPUT } from "@/app/api/minhas-mentorias/bookings/[bookingId]/tasks/[taskId]/route"
import { listNotesByBooking, listNotesForMentee } from "@/lib/db/booking-notes"
import { bookingNotes, bookings, bookingTasks, siteSettings } from "@/lib/db/schema"
import { fake } from "../helpers/fake-db"

const PUBLIC_NOTE = "11111111-1111-4111-8111-111111111111"
const PRIVATE_NOTE = "22222222-2222-4222-8222-222222222222"
const ANA = { id: "ana", role: "mentor" }
const BIA = { id: "bia", role: "mentor" }
const ADMIN = { id: "admin", role: "admin" }

const json = (body: unknown) =>
  new Request("http://localhost/x", { method: "POST", body: JSON.stringify(body) })
const noteContext = (noteId: string) => ({
  params: Promise.resolve({ id: "sessao", noteId }),
})
const context = { params: Promise.resolve({ id: "sessao" }) }

beforeEach(() => {
  vi.clearAllMocks()
  h.viewer.mockResolvedValue(ANA)
  h.session.mockResolvedValue({ email: "maria@test.com" })
  h.booking.mockResolvedValue({ id: "sessao" })
  fake.reset()
  fake.seed(bookings, [{ id: "sessao", mentorId: "ana", menteeId: "maria" }])
  const note = { bookingId: "sessao", authorId: "ana", tagId: "duvida", tagLabel: "Dúvida" }
  fake.seed(bookingNotes, [
    { ...note, id: PUBLIC_NOTE, content: "Visível", isPrivate: false },
    { ...note, id: PRIVATE_NOTE, content: "Segredo", isPrivate: true },
  ])
})

describe("registros do Acompanhamento", () => {
  it("o mentorado nunca recebe registros privados", async () => {
    expect((await listNotesForMentee("sessao")).map((note) => note.content)).toEqual(["Visível"])
  })

  it("'Só eu vejo' vale até para o admin", async () => {
    const contents = async (viewer: string) =>
      (await listNotesByBooking(["sessao"], viewer)).get("sessao")?.map((note) => note.content)
    expect(await contents("ana")).toEqual(["Visível", "Segredo"])
    expect(await contents("admin")).toEqual(["Visível"])

    h.viewer.mockResolvedValue(ADMIN)
    expect((await notePUT(json({ content: "x" }), noteContext(PRIVATE_NOTE))).status).toBe(404)
    expect((await noteDELETE(json({}), noteContext(PRIVATE_NOTE))).status).toBe(404)
    // Tornar privado o registro de outra pessoa o esconderia de quem escreveu.
    expect((await notePUT(json({ is_private: true }), noteContext(PUBLIC_NOTE))).status).toBe(403)
  })

  it("outro mentor não registra, edita nem remove", async () => {
    h.viewer.mockResolvedValue(BIA)
    const body = { content: "x", tag_id: "duvida" }
    expect((await notePOST(json(body), context)).status).toBe(404)
    expect((await notePUT(json(body), noteContext(PUBLIC_NOTE))).status).toBe(404)
    expect((await noteDELETE(json({}), noteContext(PUBLIC_NOTE))).status).toBe(404)
    expect(fake.rows(bookingNotes)).toHaveLength(2)
  })

  it("registra com a etiqueta do mentor e recusa etiqueta desconhecida", async () => {
    const res = await notePOST(
      json({ content: " Negociar salário ", tag_id: "duvida", is_private: true }),
      context,
    )
    expect(res.status).toBe(201)
    expect(fake.rows(bookingNotes).at(-1)).toMatchObject({
      authorId: "ana",
      tagLabel: "Dúvida",
      content: "Negociar salário",
      isPrivate: true,
    })
    expect((await notePOST(json({ content: "x", tag_id: "nao-existe" }), context)).status).toBe(400)
  })
})

describe("tarefas do mentor", () => {
  it("não aparecem nem podem ser concluídas pelo mentorado", async () => {
    fake.seed(bookingTasks, [
      { id: "t1", bookingId: "sessao", title: "Revisar CV", assignee: "mentee", completed: false },
      { id: "t2", bookingId: "sessao", title: "Indicar vaga", assignee: "mentor", completed: false },
    ])
    const params = (taskId: string) => ({
      params: Promise.resolve({ bookingId: "sessao", taskId }),
    })

    const { data } = await (await menteeTasksGET(json({}), params(""))).json()
    expect(data.map((task: { id: string }) => task.id)).toEqual(["t1"])

    expect((await menteeTaskPUT(json({ completed: true }), params("t2"))).status).toBe(404)
    expect((await menteeTaskPUT(json({ completed: true }), params("t1"))).status).toBe(200)
  })
})

describe("configurações do mentor", () => {
  const load = async () => (await (await settingsGET()).json()).data

  it("sem configuração própria, usa o checklist da plataforma", async () => {
    fake.seed(siteSettings, [
      { key: "mentorship_checklist", value: [{ id: "a", label: "Da plataforma" }] },
    ])
    const data = await load()
    expect(data.checklist).toEqual([{ id: "a", label: "Da plataforma" }])
    expect(data.noteTags.length).toBeGreaterThan(0)
  })

  it("salva as do próprio mentor e exige ao menos uma etiqueta", async () => {
    const own = { noteTags: [{ id: "x", label: "Vitória" }], checklist: [] }
    expect((await settingsPUT(json(own))).status).toBe(200)
    expect(await load()).toEqual(own)
    expect((await settingsPUT(json({ noteTags: [] }))).status).toBe(400)

    h.viewer.mockResolvedValue(BIA)
    expect((await load()).noteTags).not.toEqual(own.noteTags)
  })
})
