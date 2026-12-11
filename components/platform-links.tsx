"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Globe,
  NotebookPen,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { trackPageEvent } from "@/lib/track-page";

type PlatformLink = {
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  featured?: boolean;
};

const links: PlatformLink[] = [
  {
    label: "Vagas Brasil",
    description: "Oportunidades nacionais em tecnologia para seu próximo passo",
    href: "/jobs?scope=national",
    icon: Briefcase,
  },
  {
    label: "Vagas Internacionais",
    description: "Vagas globais remotas com requisito de inglês",
    href: "/jobs?scope=international",
    icon: Globe,
  },
  {
    label: "Conteúdos",
    description: "Guias, artigos e materiais para estudar com foco",
    href: "/content",
    icon: BookOpen,
  },
  {
    label: "Minhas Mentorias",
    description: "Veja e baixe as anotações das suas mentorias",
    href: "/minhas-mentorias",
    icon: NotebookPen,
  },
];

export function PlatformLinks() {
  return (
    <section
      aria-label="Atalhos da plataforma"
      className="mx-auto w-full max-w-3xl px-4 py-2 sm:px-6"
    >
      <h2 className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
        Mais na plataforma
      </h2>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {links.map((link) => (
          <Link
            key={link.label}
            href={link.href}
            title={link.description}
            onClick={() => trackPageEvent("click", "platform_link")}
            className={cn(
              "group flex min-h-12 items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2.5 transition-colors duration-200 hover:border-primary/50",
              link.featured && "col-span-2",
            )}
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/[0.12] text-primary">
              <link.icon className="h-4 w-4" />
            </span>
            <span className="min-w-0 flex-1 text-sm font-medium leading-tight text-card-foreground">
              {link.label}
            </span>
            {link.badge ? (
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary">
                {link.badge}
              </span>
            ) : (
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
            )}
          </Link>
        ))}
      </div>
    </section>
  );
}
