"use client"

import { useState } from "react"
import { Pencil, Plus, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import type { MentorshipChecklistSnapshotItem } from "@/lib/types/database"
import { cn } from "@/lib/utils"

interface ChecklistTabProps {
  checklist: MentorshipChecklistSnapshotItem[]
  onSave: (checklist: MentorshipChecklistSnapshotItem[]) => Promise<boolean>
  onRemoved: (label: string, undo: () => void) => void
}

export function ChecklistTab({ checklist, onSave, onRemoved }: ChecklistTabProps) {
  const [newLabel, setNewLabel] = useState("")
  const [editing, setEditing] = useState<{ id: string; label: string } | null>(null)

  async function add() {
    const label = newLabel.trim()
    if (!label) return
    setNewLabel("")
    if (!(await onSave([...checklist, { id: crypto.randomUUID(), label, checked: false }]))) {
      setNewLabel(label)
    }
  }

  function finishRename() {
    const label = editing?.label.trim()
    if (editing && label && label !== checklist.find((item) => item.id === editing.id)?.label) {
      void onSave(checklist.map((item) => (item.id === editing.id ? { ...item, label } : item)))
    }
    setEditing(null)
  }

  function remove(item: MentorshipChecklistSnapshotItem) {
    void onSave(checklist.filter((other) => other.id !== item.id))
    onRemoved("Item removido", () => void onSave(checklist))
  }

  return (
    <div className="grid gap-3">
      {checklist.length === 0 && (
        <p className="text-sm text-muted-foreground">Nenhum item nesta sessão.</p>
      )}
      <ul className="grid gap-2">
        {checklist.map((item) => (
          <li key={item.id} className="flex items-center rounded-lg border border-border bg-card">
            {editing?.id === item.id ? (
              <Input
                autoFocus
                aria-label="Nome do item"
                value={editing.label}
                maxLength={200}
                onChange={(e) => setEditing({ id: item.id, label: e.target.value })}
                onBlur={finishRename}
                onKeyDown={(e) => {
                  if (e.key === "Enter") e.currentTarget.blur()
                  if (e.key === "Escape") {
                    e.stopPropagation()
                    setEditing(null)
                  }
                }}
                className="m-1 h-11 flex-1 text-base"
              />
            ) : (
              <>
                <label className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pl-3 text-sm">
                  <Checkbox
                    checked={item.checked}
                    className="h-5 w-5"
                    onCheckedChange={(checked) =>
                      void onSave(
                        checklist.map((other) =>
                          other.id === item.id ? { ...other, checked: checked === true } : other,
                        ),
                      )
                    }
                  />
                  <span
                    className={cn(
                      "min-w-0 break-words",
                      item.checked ? "text-muted-foreground line-through" : "text-foreground",
                    )}
                  >
                    {item.label}
                  </span>
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-11 w-11 shrink-0 text-muted-foreground"
                  aria-label={`Renomear ${item.label}`}
                  onClick={() => setEditing({ id: item.id, label: item.label })}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="h-11 w-11 shrink-0 text-muted-foreground hover:text-destructive"
                  aria-label={`Remover ${item.label}`}
                  onClick={() => remove(item)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </>
            )}
          </li>
        ))}
      </ul>

      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          void add()
        }}
      >
        <Input
          aria-label="Novo item"
          placeholder="Novo item"
          value={newLabel}
          maxLength={200}
          onChange={(e) => setNewLabel(e.target.value)}
          className="h-11 text-base"
        />
        <Button type="submit" variant="outline" className="min-h-11" disabled={!newLabel.trim()}>
          <Plus className="mr-1 h-4 w-4" />
          Adicionar
        </Button>
      </form>
      <p className="text-xs text-muted-foreground">
        As mudanças valem só para esta sessão. A lista padrão fica em Configurações.
      </p>
    </div>
  )
}
