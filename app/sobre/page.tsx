import type { Metadata } from "next"
import Link from "next/link"
import { GraduationCap, Sparkles, Users } from "lucide-react"
import { SocialLinks } from "@/components/social-links"
import { PRODUCTS } from "@/lib/products"
import { SITE_URL } from "@/lib/site"

export const metadata: Metadata = {
  title: "Sobre a MentoriasTech",
  description:
    "Conheça a MentoriasTech: plataforma gratuita de mentorias em tecnologia, ferramentas de IA para carreira e os produtos JobsTech e ArtigosTech.",
  alternates: { canonical: "/sobre" },
  openGraph: {
    title: "Sobre a MentoriasTech",
    description:
      "Plataforma gratuita de mentorias em tecnologia, ferramentas de IA, vagas e conteúdos.",
    url: `${SITE_URL}/sobre`,
    type: "website",
  },
}

const FEATURES = [
  {
    icon: Users,
    title: "Mentorias Individuais",
    description:
      "Sessões 1:1 gratuitas e pagas sobre carreira em tech, desenvolvimento web, automações RPA e preparação para entrevistas.",
  },
  {
    icon: Sparkles,
    title: "Ferramentas de IA",
    description:
      "Melhore seu currículo e perfil do LinkedIn com inteligência artificial, gratuitamente e sem cadastro.",
  },
  {
    icon: GraduationCap,
    title: "Trilhas de Recolocação",
    description:
      "Etapas estruturadas para quem busca transição de carreira ou recolocação no mercado de tecnologia.",
  },
]

export default function SobrePage() {
  return (
    <main id="conteudo" tabIndex={-1} className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="title-display mb-8 text-3xl sm:text-4xl">
        Sobre a MentoriasTech
      </h1>

      <div className="space-y-8 text-lg leading-relaxed text-muted-foreground">
        <section>
          <h2 className="title-display mb-3 text-2xl">
            Nossa Missão
          </h2>
          <p>
            A MentoriasTech nasceu com o propósito de democratizar o acesso a
            mentorias de qualidade em tecnologia. Acreditamos que orientação
            profissional não deve ser privilégio de poucos — por isso, oferecemos
            mentorias gratuitas, ferramentas de IA acessíveis e uma comunidade
            ativa de profissionais em transição de carreira.
          </p>
          <p className="mt-3">
            Nosso objetivo é ajudar desenvolvedores iniciantes, pessoas em
            transição de carreira e profissionais de tecnologia a conquistarem
            suas melhores oportunidades no mercado.
          </p>
        </section>

        <section>
          <h2 className="title-display mb-4 text-2xl">
            O que Oferecemos
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {FEATURES.map((feature) => (
              <div
                key={feature.title}
                className="rounded-2xl border border-border bg-card p-4"
              >
                <div className="mb-2 flex items-center gap-2">
                  <feature.icon className="h-4 w-4 text-primary" />
                  <h3 className="text-lg font-bold text-foreground">
                    {feature.title}
                  </h3>
                </div>
                <p className="text-base leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="title-display mb-4 text-2xl">Nossos produtos</h2>
          <ul className="space-y-4">
            {PRODUCTS.map((product) => (
              <li key={product.id}>
                <a href={product.url} className="text-link">
                  {product.name}
                </a>
                <p className="mt-1">{product.description}</p>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="title-display mb-3 text-2xl">
            Quem Somos
          </h2>
          <p>
            A MentoriasTech é uma iniciativa criada por{" "}
            <strong className="text-foreground">Adriano Monteiro</strong>,
            engenheiro de software e mentor de carreira em tecnologia. Com
            experiência em desenvolvimento web e automações RPA, Adriano
            compartilha conhecimento para ajudar outros profissionais a
            crescerem na área de tecnologia.
          </p>
          <div className="mt-4">
            <SocialLinks />
          </div>
        </section>

        <section>
          <h2 className="title-display mb-3 text-2xl">
            Contato
          </h2>
          <p>
            Tem dúvidas, sugestões ou quer saber mais? Entre em contato conosco:
          </p>
          <ul className="mt-2 list-inside list-disc space-y-1">
            <li>
              <strong className="text-foreground">E-mail:</strong>{" "}
              mentoriastech.contato@gmail.com
            </li>
            <li>
              <strong className="text-foreground">LinkedIn:</strong>{" "}
              <a
                href="https://www.linkedin.com/company/mentoriastech"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-primary underline decoration-2 underline-offset-4"
              >
                /company/mentoriastech
              </a>
            </li>
            <li>
              <strong className="text-foreground">Instagram:</strong>{" "}
              <a
                href="https://www.instagram.com/mentoriastech/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-primary underline decoration-2 underline-offset-4"
              >
                @mentoriastech
              </a>
            </li>
          </ul>
        </section>
      </div>

      <div className="mt-12 border-t border-border pt-6">
        <Link
          href="/"
          className="font-bold text-primary underline decoration-2 underline-offset-4"
        >
          Voltar para a página inicial
        </Link>
      </div>
    </main>
  )
}
