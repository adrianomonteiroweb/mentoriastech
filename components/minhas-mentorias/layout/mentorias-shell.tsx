import { MentoriasHeader } from "./mentorias-header"
import { BottomNav } from "./bottom-nav"

interface MentoriasShellProps {
  email: string
  title?: string
  children: React.ReactNode
}

export function MentoriasShell({ email, title, children }: MentoriasShellProps) {
  return (
    <div className="min-h-screen bg-background">
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
      >
        Pular para o conteúdo principal
      </a>

      <MentoriasHeader email={email} title={title} />

      <main id="conteudo-principal" className="pb-20 md:pb-0">
        {children}
      </main>

      <BottomNav />
    </div>
  )
}
