import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ShareButton } from "@/components/share-button";
import { SiteLogo } from "@/components/site-logo";
import { SocialLinks } from "@/components/social-links";
import { PRODUCTS } from "@/lib/products";

const LINKS = [
  { href: "/sobre", label: "Sobre" },
  { href: "/acessibilidade", label: "Acessibilidade" },
  { href: "/politica-de-privacidade", label: "Política de Privacidade" },
  { href: "/termos-de-uso", label: "Termos de Uso" },
  { href: "/login", label: "Área de admin" },
];

const linkClass =
  "inline-flex min-h-11 items-center gap-1 underline-offset-4 hover:underline";

export function SiteFooter() {
  return (
    <footer
      data-chrome="hide-on-focus"
      className="on-navy mt-12 border-t border-navy-border bg-navy text-navy-foreground"
    >
      <div className="mx-auto grid max-w-5xl gap-9 px-4 pb-32 pt-10 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr] lg:pb-10">
        <div>
          <SiteLogo size="md" />
          <p className="mt-4 max-w-sm text-navy-muted">
            Gostou? Compartilhe com quem também está buscando uma oportunidade em tecnologia.
          </p>
          <ShareButton
            path="/"
            title="MentoriasTech"
            text="Plataforma de mentorias em tecnologia. Conecte-se. Cresça. Transforme."
            label="Compartilhe com alguém"
            variant="outline"
            className="mt-4 h-auto min-h-12 border-2 border-input bg-transparent px-5 text-base text-foreground hover:bg-muted hover:text-foreground"
            tracking={{ type: "page", path: "/", label: "Rodapé" }}
          />
          <div className="mt-5">
            <SocialLinks />
          </div>
        </div>

        <nav aria-labelledby="rodape-produtos">
          <h2 id="rodape-produtos" className="eyebrow font-sans">
            Produtos
          </h2>
          <ul className="mt-2">
            <li>
              <Link href="/#booking" className={linkClass}>
                Mentorias
              </Link>
            </li>
            {PRODUCTS.map((product) => (
              <li key={product.id}>
                <a href={product.url} className={linkClass}>
                  {product.name}
                  <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-labelledby="rodape-site">
          <h2 id="rodape-site" className="eyebrow font-sans">
            MentoriasTech
          </h2>
          <ul className="mt-2">
            {LINKS.map((link) => (
              <li key={link.href}>
                <Link href={link.href} className={linkClass}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <p className="text-navy-muted md:col-span-3">MentoriasTech · {new Date().getFullYear()}</p>
      </div>
    </footer>
  );
}
