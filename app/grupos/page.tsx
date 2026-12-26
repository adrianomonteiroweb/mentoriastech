import type { Metadata } from "next"
import Link from "next/link"
import { EloMascot } from "@/components/elo-mascot"
import { GroupCard } from "@/components/groups/group-card"
import { ParticipationFormats } from "@/components/groups/participation-formats"
import { PageViewTracker } from "@/components/page-view-tracker"
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion"
import { listPublicGroups, type PublicGroup } from "@/lib/groups/queries"
import { SITE_URL } from "@/lib/site"

export const revalidate = 300

const TITLE = "Grupos de idiomas"
const DESCRIPTION =
  "Pratique idiomas conversando com outras pessoas, online ou presencialmente em Fortaleza. Vagas limitadas."

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/grupos" },
  openGraph: { title: TITLE, description: DESCRIPTION, url: `${SITE_URL}/grupos`, type: "website" },
}

const STEPS = [
  { title: "Peça para participar", text: "Escolha um grupo aberto e conte seu nível e seus horários." },
  { title: "Aguarde a resposta", text: "O responsável analisa o pedido e avisa você por e-mail." },
  { title: "Faça check-in", text: "Aprovado, você entra no WhatsApp e confirma presença em cada encontro." },
]

const FAQ = [
  {
    question: "Preciso já saber falar o idioma?",
    answer: "Não. Informe seu nível no pedido, ou marque “Não sei”. Errar faz parte da prática.",
  },
  {
    question: "Posso participar de mais de um grupo?",
    answer: "Sim. Faça um pedido em cada grupo. Cada um tem as próprias vagas e a própria resposta.",
  },
  {
    question: "Moro fora de Fortaleza. Posso participar?",
    answer: "Sim, dos encontros online. Os presenciais acontecem somente em Fortaleza, Ceará.",
  },
  {
    question: "Como sei se um encontro vai acontecer?",
    answer:
      "Ele começa como “À confirmar” e passa a “Confirmado” com o mínimo de participantes. O check-in abre 24 horas antes e encerra 1 hora antes. Sem o mínimo, o encontro é cancelado e quem fez check-in é avisado por e-mail.",
  },
  {
    question: "O que significa um grupo fechado?",
    answer: "Que as vagas foram preenchidas ou que os novos pedidos estão pausados. Ele pode reabrir quando houver vaga.",
  },
]

async function loadGroups(): Promise<PublicGroup[] | null> {
  try {
    return await listPublicGroups()
  } catch (error) {
    console.error("[grupos] Falha ao carregar grupos:", error)
    return null
  }
}

export default async function GruposPage() {
  const groups = await loadGroups()

  return (
    <div className="flex flex-col gap-12">
      <PageViewTracker path="/grupos" />

      <div className="flex items-center gap-6">
        <div className="min-w-0 flex-1">
          <h1 className="title-display text-balance text-3xl sm:text-5xl">
            Grupos de <span className="text-primary">idiomas</span>
          </h1>
          <p className="mt-3 max-w-xl text-lg leading-relaxed text-muted-foreground">
            Pratique conversando com pessoas que têm o mesmo objetivo que você. As vagas são
            limitadas.
          </p>
        </div>
        <EloMascot pose="acenando" height={200} className="max-sm:hidden" />
      </div>

      <section aria-labelledby="formatos-title" className="flex flex-col gap-4">
        <h2 id="formatos-title" className="title-display text-2xl sm:text-3xl">
          Como são os encontros
        </h2>
        <ParticipationFormats />
      </section>

      <section aria-labelledby="lista-title" className="flex flex-col gap-4">
        <h2 id="lista-title" className="title-display text-2xl sm:text-3xl">
          Escolha seu grupo
        </h2>
        {groups?.length ? (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {groups.map((group) => (
              <GroupCard key={group.id} group={group} />
            ))}
          </ul>
        ) : (
          <div className="surface-card flex flex-col items-center gap-3 p-8 text-center">
            <EloMascot pose={groups ? "vazio" : "erro"} height={120} />
            <p className="text-lg text-muted-foreground">
              {groups
                ? "Nenhum grupo publicado no momento."
                : "Não foi possível carregar os grupos. Tente novamente em alguns minutos."}
            </p>
          </div>
        )}
      </section>

      <section aria-labelledby="passos-title" className="flex flex-col gap-4">
        <h2 id="passos-title" className="title-display text-2xl sm:text-3xl">
          Como participar
        </h2>
        <ol className="grid gap-4 sm:grid-cols-3">
          {STEPS.map((step, index) => (
            <li key={step.title} className="flex gap-3">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground"
              >
                {index + 1}
              </span>
              <div>
                <h3 className="text-lg font-bold">{step.title}</h3>
                <p className="text-base leading-relaxed text-muted-foreground">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="text-base">
          Já participa?{" "}
          <Link
            href="/minhas-mentorias/grupos"
            className="font-bold text-primary underline decoration-2 underline-offset-4"
          >
            Entre em Meus grupos
          </Link>
        </p>
      </section>

      <section aria-labelledby="duvidas-title">
        <h2 id="duvidas-title" className="title-display text-2xl sm:text-3xl">
          Perguntas frequentes
        </h2>
        <Accordion type="single" collapsible className="mt-2">
          {FAQ.map((item) => (
            <AccordionItem key={item.question} value={item.question}>
              <AccordionTrigger className="gap-4 text-left text-lg font-bold leading-snug hover:no-underline">
                {item.question}
              </AccordionTrigger>
              <AccordionContent className="pr-8 text-base leading-relaxed text-muted-foreground">
                {item.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    </div>
  )
}
