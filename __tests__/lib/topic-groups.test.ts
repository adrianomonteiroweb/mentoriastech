import { describe, it, expect } from "vitest"
import { groupTopicsByName, normalizeTopicName } from "@/lib/booking/topic-groups"

describe("normalizeTopicName", () => {
  it("trims, lowercases and strips accents", () => {
    expect(normalizeTopicName("  Preparação para  Entrevistas ")).toBe(
      "preparacao para entrevistas",
    )
  })
})

describe("groupTopicsByName", () => {
  const topics = [
    { id: "a1", name: "Carreira em programação", description: null, mentorId: "A", mentorName: "Ana Souza", avatarUrl: "https://x/a.png" },
    { id: "b1", name: " carreira em PROGRAMACAO ", description: "Desc B", mentorId: "B", mentorName: "Bruno Lima", avatarUrl: null },
    { id: "a2", name: "Desenvolvimento Web", description: "Web", mentorId: "A", mentorName: "Ana Souza", avatarUrl: null },
  ]

  it("groups topics with the same normalized name", () => {
    const groups = groupTopicsByName(topics)
    expect(groups).toHaveLength(2)

    const carreira = groups[0]
    expect(carreira.key).toBe("carreira em programacao")
    expect(carreira.name).toBe("Carreira em programação")
    expect(carreira.options).toEqual([
      { mentorId: "A", topicId: "a1", mentorName: "Ana Souza", avatarUrl: "https://x/a.png" },
      { mentorId: "B", topicId: "b1", mentorName: "Bruno Lima", avatarUrl: null },
    ])
  })

  it("fills the description from a later topic when the first has none", () => {
    expect(groupTopicsByName(topics)[0].description).toBe("Desc B")
  })

  it("keeps a single option per mentor", () => {
    const groups = groupTopicsByName([
      ...topics,
      { id: "a3", name: "Desenvolvimento web", description: null, mentorId: "A", mentorName: "Ana Souza" },
    ])
    const web = groups.find((g) => g.key === "desenvolvimento web")!
    expect(web.options).toHaveLength(1)
    expect(web.options[0].topicId).toBe("a2")
  })

  it("keeps topics without mentor as a single option", () => {
    const groups = groupTopicsByName([{ id: "f1", name: "Tema", description: null }])
    expect(groups[0].options).toEqual([
      { mentorId: "", topicId: "f1", mentorName: "Mentor", avatarUrl: null },
    ])
  })

  it("preserves the order of first appearance", () => {
    expect(groupTopicsByName(topics).map((g) => g.name)).toEqual([
      "Carreira em programação",
      "Desenvolvimento Web",
    ])
  })
})
