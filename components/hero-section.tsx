import { ArrowDown, Clock, ShieldCheck, Video } from "lucide-react";

const DELIVERABLES = ["LinkedIn", "Currículo", "Busca de vagas", "Entrevistas"];

export function HeroSection() {
  return (
    <section className="relative overflow-hidden">
      {/* brilho da marca, apenas decorativo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 -z-10 h-64 w-64 -translate-x-1/2 rounded-full bg-primary/20 blur-3xl"
      />
      <div className="mx-auto max-w-3xl px-4 pb-2 pt-6 sm:px-6 sm:pt-10">
        {/* Badge de oferta — viés cognitivo: "FREE" heuristic (Ariely), pré-atenção via cor */}
        <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-4 py-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
          <span
            className="h-2 w-2 shrink-0 animate-pulse rounded-full bg-emerald-500"
            aria-hidden="true"
          />
          Mentoria 100% gratuita — sem custo
        </span>

        <h1 className="mt-4 text-balance text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          Converse com quem já está no mercado e{" "}
          <span className="text-primary">conquiste sua vaga em tech</span>
        </h1>

        {/* Trust row — chunking + anchoring: 1h + Google Meet + Grátis em blocos */}
        <ul
          className="mt-4 grid grid-cols-3 divide-x divide-border overflow-hidden rounded-xl border border-border bg-card text-center"
          aria-label="Como funciona a mentoria"
        >
          <li className="flex flex-col items-center gap-1 px-2 py-3">
            <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
            <span className="text-xs font-semibold text-foreground">
              1 hora
            </span>
            <span className="text-[11px] text-muted-foreground">
              por sessão
            </span>
          </li>
          <li className="flex flex-col items-center gap-1 px-2 py-3">
            <Video className="h-4 w-4 text-primary" aria-hidden="true" />
            <span className="text-xs font-semibold text-foreground">
              Google Meet
            </span>
            <span className="text-[11px] text-muted-foreground">
              de onde quiser
            </span>
          </li>
          <li className="flex flex-col items-center gap-1 px-2 py-3">
            <ShieldCheck
              className="h-4 w-4 text-emerald-500"
              aria-hidden="true"
            />
            <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              Grátis
            </span>
            <span className="text-[11px] text-muted-foreground">
              para sempre
            </span>
          </li>
        </ul>

        <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
          Escolha um mentor e um tema. Na conversa, revisamos juntos:
        </p>

        <ul className="mt-2 flex flex-wrap gap-2" aria-label="O que revisamos">
          {DELIVERABLES.map((item) => (
            <li
              key={item}
              className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium"
            >
              {item}
            </li>
          ))}
        </ul>

        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          <a
            href="#mentores"
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-6 text-base font-semibold text-primary-foreground shadow-lg shadow-primary/20 transition-colors hover:bg-primary/90"
          >
            Escolher meu mentor — é grátis
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
          </a>
          <a
            href="#booking"
            className="flex min-h-12 items-center justify-center rounded-2xl border border-border bg-card px-6 text-sm font-semibold text-foreground transition-colors hover:border-primary/50"
          >
            Ir direto ao agendamento
          </a>
        </div>

        {/* Redução de ansiedade — loss aversion: sem risco de compromisso */}
        <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground sm:justify-start">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Sem compromisso · cancele quando quiser
        </p>
      </div>
    </section>
  );
}
