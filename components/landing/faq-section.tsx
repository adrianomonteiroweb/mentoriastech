import { EloMascot } from "@/components/elo-mascot";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export const FAQ_ITEMS = [
  {
    question: "As mentorias são realmente gratuitas?",
    answer:
      "Sim. Reservamos cerca de 20% da agenda de cada mês exclusivamente para mentorias gratuitas, sem pegadinha ou cobrança escondida durante a conversa.",
  },
  {
    question: "Por que as vagas gratuitas são limitadas e o que fazer se não houver horário hoje?",
    answer:
      "Para manter a qualidade de cada atendimento e conciliar as sessões com a rotina de trabalho, abrimos um número fixo de horários por mês. Novos blocos são liberados no início de cada mês.",
  },
  {
    question: "Como funciona o agendamento e a escolha do mentor?",
    answer:
      "Escolha o tema que mais combina com o seu momento atual, responda à triagem rápida e selecione um horário livre. Cada tema já direciona para o mentor com maior aderência ao assunto.",
  },
  {
    question: "Preciso ter conhecimento prévio e como devo me preparar?",
    answer:
      "Não é necessário ter experiência prévia. Antes da sessão (de cerca de 30 minutos), separe 1 ou 2 dúvidas principais e links relevantes (currículo, LinkedIn, GitHub ou código).",
  },
];

const FAQ_JSON_LD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQ_ITEMS.map((item) => ({
    "@type": "Question",
    name: item.question,
    acceptedAnswer: { "@type": "Answer", text: item.answer },
  })),
};

export function FaqSection() {
  return (
    <section
      id="duvidas"
      aria-labelledby="faq-title"
      className="mx-auto w-full max-w-3xl scroll-mt-20 px-4 py-8 sm:px-6"
    >
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(FAQ_JSON_LD) }}
      />
      <div className="flex items-center gap-4">
        <h2 id="faq-title" className="flex-1 text-2xl font-bold tracking-tight text-foreground">
          Perguntas frequentes
        </h2>
        <EloMascot pose="duvida" height={88} />
      </div>
      <Accordion type="single" collapsible className="mt-2">
        {FAQ_ITEMS.map((item) => (
          <AccordionItem key={item.question} value={item.question}>
            <AccordionTrigger className="gap-4 text-left leading-snug hover:no-underline">
              {item.question}
            </AccordionTrigger>
            <AccordionContent className="pr-8 text-base leading-relaxed text-muted-foreground">
              {item.answer}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
}
