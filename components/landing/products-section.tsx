"use client";

import { ArrowUpRight } from "lucide-react";
import { ProductLogo } from "@/components/product-logo";
import { PRODUCTS } from "@/lib/products";
import { trackPageEvent } from "@/lib/track-page";
import { cn } from "@/lib/utils";

/** Apresenta a JobsTech e a ArtigosTech. */
export function ProductsSection() {
  return (
    <section
      id="produtos"
      aria-labelledby="produtos-title"
      className="mx-auto w-full max-w-5xl scroll-mt-20 px-4 py-10 sm:px-6"
    >
      <p className="eyebrow">Também da MentoriasTech</p>
      <h2 id="produtos-title" className="title-display mt-2 text-3xl">
        Vagas e conteúdos agora têm casa própria
      </h2>
      <ul className="mt-6 grid gap-4 md:grid-cols-2">
        {PRODUCTS.map((product) => (
          <li key={product.id} className="surface-card flex flex-col overflow-hidden">
            <div
              aria-hidden="true"
              className={cn(
                "h-4 border-b border-border",
                product.id === "jobstech" ? "bg-jobstech" : "bg-artigostech",
              )}
            />
            <div className="flex flex-1 flex-col items-start p-6 sm:p-8">
              <h3>
                <span className="sr-only">{product.name}</span>
                <ProductLogo product={product.id} className="h-[4.5rem]" />
              </h3>
              <p className="mb-6 mt-5 text-lg leading-relaxed">{product.description}</p>
              <a
                href={product.url}
                onClick={() => trackPageEvent("click", "platform_link")}
                className="btn btn-primary mt-auto w-full text-lg sm:w-auto"
              >
                {product.cta}
                <span className="sr-only"> na {product.name}</span>
                <ArrowUpRight className="h-5 w-5 shrink-0" aria-hidden="true" />
              </a>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
