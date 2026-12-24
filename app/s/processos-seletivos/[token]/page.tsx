import { SiteLogo } from "@/components/site-logo"
import { ReadingControls } from "@/components/theme-toggle"
import { SelectionProcessView } from "@/components/shared/selection-process-view"

interface PageProps {
  params: Promise<{ token: string }>
}

export default async function SharedSelectionProcessPage({ params }: PageProps) {
  const { token } = await params

  return (
    <div className="min-h-screen bg-background">
      <header data-chrome="hide-on-focus" className="border-b-2 bg-card">
        <div className="container mx-auto flex flex-wrap items-center gap-3 px-4 py-3">
          <SiteLogo />
          <h1 className="mr-auto text-lg font-bold">Processo Seletivo</h1>
          <ReadingControls />
        </div>
      </header>
      <main className="container mx-auto max-w-5xl">
        <SelectionProcessView token={token} />
      </main>
    </div>
  )
}
