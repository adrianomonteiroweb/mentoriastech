"use client"

import { MentoriasShell } from "@/components/minhas-mentorias/layout/mentorias-shell"
import { ToolsGrid } from "@/components/minhas-mentorias/tools-grid"

interface Props {
  email: string
}

export function FerramentasClient({ email }: Props) {
  return (
    <MentoriasShell email={email} title="Ferramentas">
      <div className="mx-auto max-w-2xl px-4 py-6 flex flex-col gap-6">
        <ToolsGrid />
      </div>
    </MentoriasShell>
  )
}
