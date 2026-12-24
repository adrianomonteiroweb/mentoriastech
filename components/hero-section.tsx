import { CalendarDays, Clock, Gift, Video } from "lucide-react";
import { EloMascot } from "@/components/elo-mascot";
import { FREE_SESSION_MINUTES } from "@/lib/booking/session-duration";

const FACTS = [
  { icon: Clock, label: `${FREE_SESSION_MINUTES} min` },
  { icon: Video, label: "Google Meet" },
  { icon: Gift, label: "Gratuito" },
];

export function HeroSection() {
  return (
    <section className="mx-auto flex w-full max-w-5xl items-center gap-4 px-4 pb-8 pt-8 sm:gap-10 sm:px-6 sm:pb-12 sm:pt-14 lg:gap-16 lg:pb-16 lg:pt-20">
      <div className="min-w-0 flex-1">
        <p className="eyebrow mb-3">Mentoria gratuita em tecnologia</p>
        <h1 className="title-display text-balance text-4xl sm:text-5xl lg:text-6xl">
          Destrave seu próximo passo <span className="text-primary">em tech</span>
        </h1>
        <p className="mt-4 max-w-lg text-pretty text-lg leading-relaxed text-muted-foreground lg:mt-6 lg:text-xl">
          Uma conversa individual com quem já está no mercado, sobre carreira ou código.
        </p>

        <a
          href="#booking"
          className="btn btn-primary mt-6 text-lg lg:mt-8 lg:min-h-14 lg:px-8 lg:text-xl"
        >
          <CalendarDays className="hidden h-4 w-4 sm:block" aria-hidden="true" />
          Agendar mentoria gratuita
        </a>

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

      <EloMascot pose="acenando" height={300} priority className="max-sm:!h-[176px] max-sm:!w-[100px] lg:!h-[400px] lg:!w-[228px]" />
    </section>
  );
}
