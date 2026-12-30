import { expect, test, type Page } from "@playwright/test"
import type { TopicExtra } from "../lib/booking/topic-extras"
import { ANA, BRUNO, mockBookingApi, type TopicFixture } from "./booking-api"

const LEVEL: TopicExtra = {
  id: "nivel",
  label: "Nível",
  type: "select",
  required: true,
  options: ["Iniciante", "Intermediário", "Avançado"],
}
const DIFFICULTY: TopicExtra = {
  id: "dificuldade",
  label: "Principal dificuldade",
  type: "textarea",
  required: false,
}

/** Nome criado no painel, fora do catálogo inicial do código. */
const english = (config: Partial<TopicFixture> = {}): TopicFixture => ({
  id: "33333333-3333-4333-8333-333333333333",
  name: "Inglês para dailies",
  requires_materials: false,
  extras: [LEVEL, DIFFICULTY],
  ...config,
})

const heading = (page: Page, name: string) => page.getByRole("heading", { name, exact: true })
const materials = (page: Page) => heading(page, "Seu currículo e LinkedIn")
const context = (page: Page) => heading(page, "Um pouco mais sobre você")
const review = (page: Page) => heading(page, "Tudo certo?")
const next = (page: Page) => page.getByRole("button", { name: "Próximo", exact: true })

async function chooseTopic(page: Page, name = "Inglês para dailies") {
  await page.goto("/")
  await page.getByRole("button", { name: /Já sei o tema/ }).click()
  await page.getByRole("radio", { name: new RegExp(name) }).click()
}

/** Da escolha do momento até enviar os dados de contato. */
async function fillUntilContact(page: Page, time = "20:00") {
  await page.getByRole("radio", { name: "Em transição ou estudando" }).click()
  await next(page).click()
  await page.getByRole("radio", { name: new RegExp(time) }).click()
  await next(page).click()
  await page.getByLabel("Nome e sobrenome").fill("Maria Teste")
  await page.getByLabel("E-mail", { exact: true }).fill("maria@test.com")
  await page.getByRole("textbox", { name: "WhatsApp" }).fill("85999990000")
  await page.getByLabel("Onde conheceu a mentoria?").selectOption("linkedin")
  await next(page).click()
}

async function submit(page: Page) {
  await page.getByRole("button", { name: "Solicitar mentoria", exact: true }).click()
}

test("tema sem materiais pede só as perguntas próprias e envia as respostas", async ({ page }) => {
  const api = await mockBookingApi(page, [english()])
  await chooseTopic(page)
  await fillUntilContact(page)

  await expect(context(page)).toBeVisible()
  await expect(materials(page)).toHaveCount(0)

  await expect(next(page)).toBeDisabled()
  await page.getByRole("radio", { name: "Iniciante" }).click()
  await page.getByLabel(/Principal dificuldade/).fill("Falar na daily")
  await next(page).click()

  await expect(review(page)).toBeVisible()
  await expect(page.getByText("Iniciante", { exact: true })).toBeVisible()
  await expect(page.getByText("Falar na daily")).toBeVisible()
  await expect(page.getByRole("button", { name: "Alterar materiais" })).toHaveCount(0)

  await submit(page)
  await expect(heading(page, "Solicitação enviada!")).toBeVisible()

  expect(api.lastDraft()).toMatchObject({
    topicId: english().id,
    mentorId: ANA,
    topicContext: { nivel: "Iniciante", dificuldade: "Falar na daily" },
  })
  expect(api.sentTo("/api/booking/draft/materials")).toHaveLength(0)
  expect(api.sentTo("/api/booking")).toHaveLength(1)
})

test("tema sem materiais e sem perguntas vai do contato direto à confirmação", async ({ page }) => {
  await mockBookingApi(page, [english({ extras: null })])
  await chooseTopic(page)
  await fillUntilContact(page)

  await expect(review(page)).toBeVisible()
  await page.getByRole("button", { name: /Voltar/ }).click()
  await expect(heading(page, "Como falamos com você?")).toBeVisible()
})

test("a escolha do admin vale também com mais de um mentor", async ({ page }) => {
  const api = await mockBookingApi(page, [
    english({
      extras: null,
      mentors: [
        { id: ANA, name: "Ana Souza" },
        { id: BRUNO, name: "Bruno Lima" },
      ],
    }),
  ])
  await chooseTopic(page)
  await page.getByRole("radio", { name: "Bruno Lima" }).click()
  await fillUntilContact(page, "09:00")

  await expect(review(page)).toBeVisible()
  expect(api.lastDraft()).toMatchObject({ mentorId: BRUNO, topicId: english().id })
})

test("materiais ligados no painel são pedidos mesmo em tema técnico do catálogo", async ({ page }) => {
  const name = "Desenvolvimento com IA"
  await mockBookingApi(page, [english({ name, requires_materials: true, extras: null })])
  await chooseTopic(page, name)
  await fillUntilContact(page)

  await expect(materials(page)).toBeVisible()
  await expect(next(page)).toBeDisabled()
})

test("materiais e perguntas aparecem em sequência, com envio de arquivo", async ({ page }) => {
  const essay: TopicExtra = {
    id: "redacao",
    label: "Redação",
    type: "file",
    required: true,
    accept: ".pdf",
  }
  const pdf = { mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n") }
  const api = await mockBookingApi(page, [english({ requires_materials: true, extras: [LEVEL, essay] })])
  await chooseTopic(page)
  await fillUntilContact(page)

  await expect(materials(page)).toBeVisible()
  await page.getByLabel(/Currículo/).setInputFiles({ name: "curriculo.pdf", ...pdf })
  await page.getByRole("textbox", { name: "LinkedIn" }).fill("linkedin.com/in/maria")
  await next(page).click()

  await expect(context(page)).toBeVisible()
  const file = page.locator('input[type="file"]')
  await file.setInputFiles({ name: "redacao.txt", mimeType: "text/plain", buffer: Buffer.from("x") })
  await expect(page.getByText("Formato não aceito. Use: .pdf")).toBeVisible()
  await file.setInputFiles({ name: "redacao.pdf", ...pdf })
  await expect(page.getByText("redacao.pdf")).toBeVisible()
  await expect(next(page)).toBeDisabled()
  await page.getByRole("radio", { name: "Avançado" }).click()
  await next(page).click()

  await expect(review(page)).toBeVisible()
  await expect(page.getByText("Arquivo enviado")).toBeVisible()
  expect(api.lastDraft().topicContext).toEqual({
    nivel: "Avançado",
    redacao: "https://blob.test/booking-extras/redacao.pdf",
  })
})

test("recarregar a página retoma as perguntas do tema com as respostas", async ({ page }) => {
  await mockBookingApi(page, [english()])
  await chooseTopic(page)
  await fillUntilContact(page)
  await page.getByRole("radio", { name: "Intermediário" }).click()
  await page.getByLabel(/Principal dificuldade/).fill("Escuta")
  // O rascunho deste aparelho é gravado 400 ms depois da última mudança.
  await page.waitForTimeout(1_000)

  await page.reload()
  await page.getByRole("button", { name: "Continuar", exact: true }).click()

  await expect(context(page)).toBeVisible()
  await expect(page.getByRole("radio", { name: "Intermediário" })).toBeChecked()
  await expect(page.getByLabel(/Principal dificuldade/)).toHaveValue("Escuta")
})

test("servidor que ainda espera uma resposta leva de volta às perguntas", async ({ page }) => {
  const api = await mockBookingApi(page, [english()])
  await chooseTopic(page)
  await fillUntilContact(page)
  await page.getByRole("radio", { name: "Iniciante" }).click()
  await next(page).click()

  const error = "Para solicitar a mentoria, responda: Nível."
  api.rejectNextSubmit(400, { error, code: "extras" })
  await submit(page)

  await expect(page.getByText(error)).toBeVisible()
  await expect(context(page)).toBeVisible()
  await next(page).click()
  await submit(page)
  await expect(heading(page, "Solicitação enviada!")).toBeVisible()
})
