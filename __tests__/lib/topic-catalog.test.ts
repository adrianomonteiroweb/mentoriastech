import { describe, expect, it } from "vitest"
import {
  findCatalogTopic,
  getStageLabel,
  getSuggestedTopicSlug,
  getTopicsForFocus,
  STAGE_OPTIONS,
  STAGE_VALUES,
  TOPIC_CATALOG,
} from "@/lib/booking/topic-catalog"

const all = TOPIC_CATALOG.map(({ name }) => ({ name }))
const slugs = (topics: { name: string }[]) => topics.map((t) => findCatalogTopic(t.name)?.slug)

describe("topic-catalog", () => {
  it("tem 8 temas, 4 por frente", () => {
    expect(TOPIC_CATALOG).toHaveLength(8)
    expect(TOPIC_CATALOG.filter((t) => t.track === "carreira")).toHaveLength(4)
    expect(TOPIC_CATALOG.filter((t) => t.track === "tecnico")).toHaveLength(4)
  })

  it("mostra só os 4 temas da rota escolhida", () => {
    expect(slugs(getTopicsForFocus("carreira", all))).toEqual([
      "transicao-de-carreira",
      "curriculo-linkedin-portfolio",
      "processos-seletivos",
      "sos-sobrecarga",
    ])
    expect(slugs(getTopicsForFocus("tecnico", all))).toEqual([
      "programacao-do-zero",
      "desenvolvimento-web",
      "desenvolvimento-com-ia",
      "ingles-tech",
    ])
  })

  it("quem está travado vê o SOS primeiro, com uma porta de cada frente", () => {
    expect(slugs(getTopicsForFocus("travado", all))).toEqual([
      "sos-sobrecarga",
      "transicao-de-carreira",
      "programacao-do-zero",
    ])
    expect(getSuggestedTopicSlug("travado")).toBe("sos-sobrecarga")
    expect(getSuggestedTopicSlug("carreira")).toBeNull()
  })

  it("reconhece o tema sem acentos e com outra caixa", () => {
    expect(findCatalogTopic("TRANSICAO DE CARREIRA E DIRECIONAMENTO")?.slug).toBe(
      "transicao-de-carreira",
    )
    expect(findCatalogTopic("Automações RPA")).toBeNull()
  })

  it("sem temas do catálogo no banco, mostra todos em vez de nenhum", () => {
    const old = [{ name: "Automações RPA" }, { name: "Busca de oportunidades" }]
    expect(getTopicsForFocus("carreira", old)).toEqual(old)
  })

  it("tema sem frente só aparece na lista completa", () => {
    const topics = [...all, { name: "Automações RPA" }]
    expect(getTopicsForFocus("tecnico", topics)).not.toContainEqual({ name: "Automações RPA" })
    expect(getTopicsForFocus("", topics)).toContainEqual({ name: "Automações RPA" })
  })

  it("tema criado pelo admin entra na frente que ele escolheu", () => {
    const created = { name: "Liderança técnica", track: "carreira" as const }
    const topics = [...all.map((t) => ({ ...t, track: null })), created]
    expect(getTopicsForFocus("carreira", topics)).toContainEqual(created)
    expect(getTopicsForFocus("tecnico", topics)).not.toContainEqual(created)
  })

  it("valores aceitos pela API são os mesmos oferecidos na tela", () => {
    expect(STAGE_OPTIONS.map((option) => option.value)).toEqual([...STAGE_VALUES])
    expect(getStageLabel("buscando")).toBe("Buscando oportunidade ou em processo seletivo")
    expect(getStageLabel("outro")).toBeNull()
  })
})
