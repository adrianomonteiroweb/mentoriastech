"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BookOpen, Briefcase, CalendarDays } from "lucide-react";
import { PRODUCTS } from "@/lib/products";

const ICONS = { jobstech: Briefcase, artigostech: BookOpen };

/**
 * Mostra os três sites e marca o atual. Existe igual na JobsTech e na ArtigosTech:
 * uma mudança aqui vale para os três repositórios.
 */
export function FamilyBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Sites da MentoriasTech"
      data-chrome="hide-on-focus"
      className="bg-card text-foreground"
    >
      <ul className="mx-auto flex max-w-5xl flex-wrap px-4 pt-1 sm:gap-1 sm:px-6">
        <li className="flex-1 sm:flex-none">
          <Link
            href="/"
            aria-label="Mentorias, MentoriasTech"
            aria-current={pathname === "/" ? "page" : "true"}
            className="family-link"
          >
            <CalendarDays className="h-5 w-5 shrink-0 max-[359px]:hidden" aria-hidden="true" />
            Mentorias
          </Link>
        </li>
        {PRODUCTS.map((product) => {
          const Icon = ICONS[product.id];
          return (
            <li key={product.id} className="flex-1 sm:flex-none">
              <a
                href={product.url}
                aria-label={`${product.shortLabel}, ${product.name}`}
                className="family-link"
              >
                <Icon className="h-5 w-5 shrink-0 max-[359px]:hidden" aria-hidden="true" />
                {product.shortLabel}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
