import type { MetadataRoute } from "next"
import { SITE_URL } from "@/lib/site"

type ChangeFreq = MetadataRoute.Sitemap[number]["changeFrequency"]

// Vagas e conteúdos têm sitemap próprio na JobsTech e na ArtigosTech.
export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date()

  const staticRoutes: {
    path: string
    priority: number
    changeFrequency: ChangeFreq
  }[] = [
    { path: "/", priority: 1, changeFrequency: "daily" },
    { path: "/grupos", priority: 0.8, changeFrequency: "weekly" },
    { path: "/schedule", priority: 0.5, changeFrequency: "weekly" },
    { path: "/sobre", priority: 0.5, changeFrequency: "monthly" },
    { path: "/acessibilidade", priority: 0.4, changeFrequency: "monthly" },
    { path: "/minhas-mentorias", priority: 0.5, changeFrequency: "monthly" },
    { path: "/politica-de-privacidade", priority: 0.3, changeFrequency: "yearly" },
    { path: "/termos-de-uso", priority: 0.3, changeFrequency: "yearly" },
  ]

  return staticRoutes.map((route) => ({
    url: `${SITE_URL}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }))
}
