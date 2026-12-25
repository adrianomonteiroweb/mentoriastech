import { Clock, Gift, Video } from "lucide-react";
import { EloMascot } from "@/components/elo-mascot";
import { HeroActions } from "@/components/hero-actions";
import { FREE_SESSION_MINUTES } from "@/lib/booking/session-duration";

const FACTS = [
  { icon: Clock, label: `${FREE_SESSION_MINUTES} min` },
  { icon: Video, label: "Google Meet" },
  { icon: Gift, label: "Gratuito" },
];

/**
 * Abertura da home. No celular, o Elo fica ao lado do título e as três ações
 * ocupam a largura toda, para caber sem rolar em telas de 375 × 553.
 */
export function HeroSection() {
  return (
    <section className="mx-auto grid w-full max-w-5xl grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 px-4 pb-8 pt-5 sm:gap-x-10 sm:px-6 sm:pb-12 sm:pt-12 lg:gap-x-16 lg:pb-16 lg:pt-16">
      <div className="min-w-0 sm:self-end">
        <p className="eyebrow mb-3 max-sm:hidden">Mentoria gratuita em tecnologia</p>
        <h1 className="title-display text-balance text-3xl sm:text-5xl lg:text-6xl">
          Destrave seu próximo passo <span className="text-primary">em tech</span>
        </h1>
      </div>

      <EloMascot
        pose="acenando"
        height={300}
        priority
        className="max-sm:!h-[120px] max-sm:!w-[68px] sm:row-span-2 lg:!h-[400px] lg:!w-[228px]"
      />

      <div className="col-span-2 min-w-0 sm:col-span-1 sm:self-start">
        <p className="mt-3 max-w-lg text-pretty text-lg leading-normal text-muted-foreground sm:mt-4 lg:text-xl">
          Conversa individual com quem já está no mercado.
        </p>

        <HeroActions />

        <ul
          aria-label="Como é a mentoria"
          className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-base font-semibold lg:mt-6 lg:gap-x-6 lg:text-lg"
        >
          {FACTS.map(({ icon: Icon, label }) => (
            <li key={label} className="flex items-center gap-1.5">
              <Icon className="h-5 w-5 text-brand" aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
