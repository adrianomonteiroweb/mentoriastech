import type { Metadata } from "next"
import { OpenReadingPanelButton } from "@/components/open-reading-panel-button"

export const metadata: Metadata = {
  title: "Acessibilidade",
  description:
    "Recursos de leitura da MentoriasTech para baixa visão: texto até 200%, alto contraste, espaçamento confortável e modo foco.",
  alternates: { canonical: "/acessibilidade" },
}

const RESOURCES = [
  {
    title: "Texto até 200%",
    text: "Aumenta a página inteira, em cinco níveis, e se soma ao zoom do navegador.",
  },
  {
    title: "Claro, escuro e alto contraste",
    text: "O site começa com o tema do seu aparelho. Você pode trocar quando quiser.",
  },
  {
    title: "Espaçamento confortável",
    text: "Abre espaço entre letras, palavras e linhas nos textos.",
  },
  { title: "Modo foco", text: "Esconde menu e rodapé. A tecla Esc traz tudo de volta." },
  {
    title: "Letras fáceis de distinguir",
    text: "Os textos usam a fonte Atkinson Hyperlegible, do Braille Institute, que diferencia I, l e 1.",
  },
  {
    title: "Teclado",
    text: "O contorno que mostra onde você está é grosso e contrasta com o fundo.",
  },
]

export default function AcessibilidadePage() {
  return (
    <main id="conteudo" tabIndex={-1} className="mx-auto max-w-3xl px-4 pt-8 sm:px-6 sm:pt-12">
      <h1 className="title-display text-4xl sm:text-5xl">Acessibilidade</h1>
      <p className="mt-4 text-xl leading-relaxed">
        Use o botão <strong>Aa</strong>, no topo da página, para deixar a leitura do seu jeito. Os
        ajustes ficam salvos neste aparelho.
      </p>
      <OpenReadingPanelButton className="btn btn-primary mt-6 text-lg">
        <span aria-hidden="true">Aa</span>
        Ajustar leitura
      </OpenReadingPanelButton>

      <h2 className="title-display mt-12 text-3xl">Recursos</h2>
      <dl className="hairline-list surface-card mt-4">
        {RESOURCES.map((resource) => (
          <div key={resource.title} className="px-4 py-4 sm:px-6">
            <dt className="text-lg font-bold">{resource.title}</dt>
            <dd className="mt-1 text-muted-foreground">{resource.text}</dd>
          </div>
        ))}
      </dl>

      <h2 className="title-display mt-12 text-3xl">Compromisso e limites</h2>
      <p className="mt-4 text-lg leading-relaxed">
        Nossa meta é atender ao nível AA das{" "}
        <a href="https://www.w3.org/TR/WCAG22/" className="text-link">
          diretrizes WCAG 2.2
        </a>
        . PDFs e páginas de outros sites podem não ter a mesma acessibilidade.
      </p>

      <h2 className="title-display mt-12 text-3xl">Encontrou uma barreira?</h2>
      <p className="mt-4 text-lg leading-relaxed">
        Escreva para{" "}
        <a href="mailto:mentoriastech.contato@gmail.com" className="text-link">
          mentoriastech.contato@gmail.com
        </a>{" "}
        e conte em qual página aconteceu e qual aparelho e navegador você usa.
      </p>
    </main>
  )
}
