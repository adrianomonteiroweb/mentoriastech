"use client"

import { Undo2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import type { UndoState } from "@/hooks/use-undoable-delete"

/** Fica dentro do dialog: um toast por cima de um dialog modal não recebe cliques. */
export function UndoBar({ undo }: { undo: UndoState }) {
  return (
    <div
      role="status"
      className="flex items-center justify-between gap-3 rounded-lg bg-secondary px-3 text-sm text-foreground"
    >
      {undo.label}
      <Button type="button" variant="ghost" className="min-h-11 text-primary" onClick={undo.run}>
        <Undo2 className="mr-1 h-4 w-4" aria-hidden="true" />
        Desfazer
      </Button>
    </div>
  )
}
