"use client";

import { ArrowUpRight, BookOpen, Briefcase, CalendarDays } from "lucide-react";
import { PRODUCTS } from "@/lib/products";
import { trackPageEvent } from "@/lib/track-page";
import { cn } from "@/lib/utils";

const STYLES = {
  jobstech: { icon: Briefcase, tile: "bg-jobstech text-jobstech-foreground" },
  artigostech: { icon: BookOpen, tile: "bg-artigostech text-artigostech-foreground" },
};

/** As três ações da abertura: agendar, ir para a JobsTech e ir para a ArtigosTech. */
export function HeroActions() {
  return (
    // O id avisa a barra inferior (ThumbDock) quando estas ações saem da tela.
    <div id="acoes-iniciais" className="mt-4 grid max-w-lg grid-cols-2 gap-3 sm:mt-6">
      <a
        href="#booking"
        onClick={() => trackPageEvent("click", "hero_booking")}
        className="btn btn-primary col-span-2 text-lg lg:min-h-14 lg:text-xl"
      >
        <CalendarDays className="h-5 w-5 shrink-0" aria-hidden="true" />
        Agendar mentoria gratuita
      </a>
      {PRODUCTS.map((product) => {
        const { icon: Icon, tile } = STYLES[product.id];
        return (
          <a
            key={product.id}
            href={product.url}
            onClick={() => trackPageEvent("click", `hero_${product.id}`)}
            className="group flex min-h-16 min-w-0 items-center gap-2.5 rounded-[0.9rem] border-2 border-input bg-card p-2.5 hover:bg-muted sm:gap-3 sm:p-3"
          >
            <span
              className={cn(
                "flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-input max-[359px]:hidden",
                tile,
              )}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="min-w-0 flex-1 leading-tight">
              <span className="block font-bold group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">
                {product.shortCta}
              </span>
              <span className="block text-xs text-muted-foreground sm:text-base">
                {product.name}
              </span>
            </span>
            <ArrowUpRight className="hidden h-5 w-5 shrink-0 sm:block" aria-hidden="true" />
          </a>
        );
      })}
    </div>
  );
}
