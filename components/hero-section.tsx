import { ArrowDown, ShieldCheck, Sparkles } from "lucide-react";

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
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
          <Sparkles className="h-3.5 w-3.5 text-primary" />
          Mentorias gratuitas para carreira em tecnologia
        </span>

        <h1 className="mt-4 text-balance text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
          Converse com quem já está no mercado e{" "}
          <span className="text-primary">conquiste sua vaga em tech</span>
        </h1>
        <p className="mt-3 max-w-xl leading-relaxed text-muted-foreground">
          Escolha um mentor e um tema. Na conversa, revisamos juntos:
        </p>

        <ul className="mt-3 flex flex-wrap gap-2" aria-label="O que revisamos">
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
            Escolher meu mentor
            <ArrowDown className="h-4 w-4" />
          </a>
          <a
            href="#booking"
            className="flex min-h-12 items-center justify-center rounded-2xl border border-border bg-card px-6 text-sm font-semibold text-foreground transition-colors hover:border-primary/50"
          >
            Ir direto ao agendamento
          </a>
        </div>
        <p className="mt-2 flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground sm:justify-start">
          <ShieldCheck className="h-3.5 w-3.5" />
          100% gratuita · sem compromisso
        </p>
      </div>
    </section>
  );
}
