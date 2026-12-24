import Link from "next/link"
import { EloMascot } from "@/components/elo-mascot"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"
import { ARTIGOSTECH_URL, JOBSTECH_URL } from "@/lib/products"

export default function NotFound() {
  return (
    <>
    <SiteHeader />
    <main id="conteudo" tabIndex={-1} className="flex min-h-[70vh] flex-col items-center justify-center px-4 py-12">
      <div className="flex max-w-md flex-col items-center gap-6 text-center">
        <EloMascot pose="lupa" height={180} priority />

        <div className="space-y-2">
          <h1 className="text-4xl font-bold tracking-tight">404</h1>
          <p className="text-lg text-muted-foreground">
            Página não encontrada
          </p>
          <p className="text-sm text-muted-foreground">
            A página que você procura não existe ou foi movida.
          </p>
        </div>

        <nav className="flex flex-wrap justify-center gap-3" aria-label="Links úteis">
          <Link
            href="/"
            className="btn btn-primary"
          >
            Início
          </Link>
          <Link
            href={JOBSTECH_URL}
            className="btn"
          >
            Vagas na JobsTech
          </Link>
          <Link
            href={ARTIGOSTECH_URL}
            className="btn"
          >
            Conteúdos na ArtigosTech
          </Link>
          <Link
            href="/ferramentas"
            className="btn"
          >
            Ferramentas
          </Link>
        </nav>
      </div>
    </main>
    <SiteFooter />
    </>
  )
}
