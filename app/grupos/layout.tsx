import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"

export default function GruposLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SiteHeader />
      <main
        id="conteudo"
        tabIndex={-1}
        className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-12"
      >
        {children}
      </main>
      <SiteFooter />
    </>
  )
}
