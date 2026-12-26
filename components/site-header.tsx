"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { FamilyBar } from "@/components/family-bar";
import { SiteLogo } from "@/components/site-logo";
import { ReadingControls } from "@/components/theme-toggle";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/#temas", label: "Mentorias" },
  { href: "/grupos", label: "Grupos de idiomas" },
  { href: "/minhas-mentorias", label: "Minhas Mentorias" },
];

/** Barra dos três sites e cabeçalho das páginas públicas. O azul-marinho identifica a MentoriasTech. */
export function SiteHeader() {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setMenuOpen(false);
      menuButtonRef.current?.focus();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const renderLinks = (itemClassName: string) =>
    NAV_ITEMS.map((item) => {
      const active = pathname === item.href;
      const className = cn(
        "inline-flex min-h-11 items-center gap-1 rounded-lg px-3 font-semibold hover:bg-muted",
        active && "font-bold underline decoration-brand decoration-[3px] underline-offset-8",
        itemClassName,
      );
      return (
        <li key={item.href}>
          <Link
            href={item.href}
            aria-current={active ? "page" : undefined}
            onClick={() => setMenuOpen(false)}
            className={className}
          >
            {item.label}
          </Link>
        </li>
      );
    });

  return (
    <>
      <a href="#conteudo" className="skip-link">
        Pular para o conteúdo
      </a>
      <FamilyBar />
      <header
        data-chrome="hide-on-focus"
        className="site-header sticky top-0 z-40 on-navy border-b-2 border-navy-border bg-navy text-navy-foreground"
      >
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-2.5 sm:px-6">
          <Link href="/" aria-label="MentoriasTech: página inicial" className="rounded-lg py-1">
            <SiteLogo size="sm" />
          </Link>

          <nav aria-label="Principal" className="hidden lg:block">
            <ul className="flex flex-wrap items-center gap-1">{renderLinks("")}</ul>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5">
            <ReadingControls />
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-expanded={menuOpen}
              aria-controls="menu-principal"
              aria-label="Menu"
              className="icon-btn lg:hidden"
            >
              {menuOpen ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <nav
          id="menu-principal"
          aria-label="Menu"
          hidden={!menuOpen}
          className="max-h-[70dvh] overflow-y-auto border-t border-navy-border px-4 py-3 sm:px-6 lg:hidden"
        >
          <ul>{renderLinks("flex min-h-12 text-lg")}</ul>
        </nav>
      </header>
    </>
  );
}
