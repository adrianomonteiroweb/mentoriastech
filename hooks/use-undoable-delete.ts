"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { toast } from "sonner"

const UNDO_MS = 6000

export interface UndoState {
  label: string
  run: () => void
}

interface RemoveOptions {
  id: string
  /** Ex.: "Tarefa removida" */
  label: string
  /** Rota chamada com DELETE quando o prazo para desfazer termina */
  url: string
}

/**
 * Remoção com "Desfazer": o item some na hora e só é apagado no servidor quando o
 * prazo termina (ou ao fechar a tela). Assim, desfazer nunca precisa recriá-lo.
 */
export function useUndoableDelete() {
  const [undo, setUndo] = useState<UndoState | null>(null)
  const [removedIds, setRemovedIds] = useState<ReadonlySet<string>>(new Set())
  const pending = useRef(new Map<string, string>())
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const restore = useCallback((id: string) => {
    setRemovedIds((current) => new Set([...current].filter((item) => item !== id)))
  }, [])

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
    for (const [id, url] of pending.current) {
      pending.current.delete(id)
      // keepalive: a página pode estar fechando.
      fetch(url, { method: "DELETE", keepalive: true })
        .then((res) => {
          if (!res.ok && res.status !== 404) throw new Error()
        })
        .catch(() => {
          restore(id)
          toast.error("Não foi possível remover. Tente de novo.")
        })
    }
  }, [restore])

  /** Oferece "Desfazer" para uma ação; a remoção anterior se torna definitiva. */
  const offerUndo = useCallback(
    (label: string, onUndo: () => void) => {
      flush()
      setUndo({
        label,
        run: () => {
          if (timer.current) clearTimeout(timer.current)
          timer.current = null
          setUndo(null)
          onUndo()
        },
      })
      timer.current = setTimeout(() => {
        setUndo(null)
        flush()
      }, UNDO_MS)
    },
    [flush],
  )

  const removeLater = useCallback(
    ({ id, label, url }: RemoveOptions) => {
      offerUndo(label, () => {
        pending.current.delete(id)
        restore(id)
      })
      pending.current.set(id, url)
      setRemovedIds((current) => new Set(current).add(id))
    },
    [offerUndo, restore],
  )

  useEffect(() => {
    window.addEventListener("pagehide", flush)
    return () => {
      window.removeEventListener("pagehide", flush)
      flush()
    }
  }, [flush])

  const isRemoved = useCallback((id: string) => removedIds.has(id), [removedIds])

  return { undo, isRemoved, removeLater, offerUndo }
}
