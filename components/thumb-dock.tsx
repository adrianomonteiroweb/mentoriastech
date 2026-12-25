"use client";

import { ArrowRight, BookOpen, Briefcase } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { PRODUCTS } from "@/lib/products";
import { trackPageEvent } from "@/lib/track-page";

/**
 * Dock de ações fixo na base (mobile/tablet), na zona de alcance do polegar.
 * Só aparece depois que as ações da abertura (#acoes-iniciais) saem da tela, e
 * some no agendamento (#booking), para não cobrir o formulário. Oculto em telas grandes (lg:hidden), onde não há polegar.
 */
const ICONS = { jobstech: Briefcase, artigostech: BookOpen };

export function ThumbDock() {
  const [pastHero, setPastHero] = useState(false);
  const [atBooking, setAtBooking] = useState(false);
  const hidden = !pastHero || atBooking;

  useEffect(() => {
    const target = document.getElementById("acoes-iniciais");
    if (!target) return;
    const observer = new IntersectionObserver(([entry]) =>
      setPastHero(!entry.isIntersecting && entry.boundingClientRect.top < 0),
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const target = document.getElementById("booking");
    if (!target) return;
    const observer = new IntersectionObserver(
      ([entry]) => setAtBooking(entry.isIntersecting),
      { rootMargin: "0px 0px -55% 0px" },
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      data-chrome="hide-on-focus"
      className={cn(
        "bottom-dock fixed inset-x-0 bottom-0 z-50 transition-all duration-300 lg:hidden",
        hidden
          ? "pointer-events-none invisible translate-y-full opacity-0"
          : "translate-y-0 opacity-100",
      )}
    >
      <div className="mx-auto max-w-lg px-3 pb-[calc(env(safe-area-inset-bottom)+0.6rem)] pt-2">
        <nav
          aria-label="Ações rápidas"
          className="flex items-stretch gap-1.5 rounded-2xl border-2 border-input bg-card p-1.5 shadow-lg shadow-black/20"
        >
          {PRODUCTS.map((product) => {
            const Icon = ICONS[product.id];
            return (
              <a
                key={product.id}
                href={product.url}
                aria-label={`${product.shortLabel}, ${product.name}`}
                onClick={() => trackPageEvent("click", "dock_nav")}
                className="flex min-h-12 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-1 text-foreground transition-colors hover:bg-secondary"
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span className="text-xs font-bold leading-none">{product.shortLabel}</span>
              </a>
            );
          })}
          <a
            href="#booking"
            onClick={() => trackPageEvent("click", "dock_cta")}
            className="flex min-h-12 flex-[2.2] items-center justify-center gap-1.5 rounded-xl bg-primary px-2.5 text-center text-base font-bold leading-tight text-primary-foreground shadow-sm transition-colors hover:underline hover:decoration-2 hover:underline-offset-4"
          >
            Agendar mentoria
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </a>
        </nav>
      </div>
    </div>
  );
}
