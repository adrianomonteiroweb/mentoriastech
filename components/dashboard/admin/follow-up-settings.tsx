"use client"

import { useEffect, useState } from "react"
import { ArrowDown, ArrowUp, Loader2, Plus, Save, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"

interface Item {
  id: string
  label: string
}

interface Settings {
  noteTags: Item[]
  checklist: Item[]
}

function ItemList({
  title,
  hint,
  items,
  maxLength,
  addLabel,
  onChange,
}: {
  title: string
  hint: string
  items: Item[]
  maxLength: number
  addLabel: string
  onChange: (items: Item[]) => void
}) {
  function move(index: number, offset: number) {
    const next = [...items]
    ;[next[index], next[index + offset]] = [next[index + offset], next[index]]
    onChange(next)
  }

  return (
    <fieldset className="grid gap-2">
      <legend className="mb-1 text-sm font-medium">{title}</legend>
      <p className="text-xs text-muted-foreground">{hint}</p>
      {items.map((item, index) => (
        <div key={item.id} className="flex items-center gap-1">
          <Input
            aria-label={`${title}: item ${index + 1}`}
            value={item.label}
            maxLength={maxLength}
            onChange={(e) =>
              onChange(
                items.map((other) =>
                  other.id === item.id ? { ...other, label: e.target.value } : other,
                ),
              )
            }
            className="h-11 text-base"
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-11 w-9 shrink-0 sm:w-11"
            disabled={index === 0}
            aria-label={`Subir ${item.label || "item"}`}
            onClick={() => move(index, -1)}
          >
            <ArrowUp className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-11 w-9 shrink-0 sm:w-11"
            disabled={index === items.length - 1}
            aria-label={`Descer ${item.label || "item"}`}
            onClick={() => move(index, 1)}
          >
            <ArrowDown className="h-4 w-4" />
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-11 w-9 shrink-0 text-destructive sm:w-11"
            aria-label={`Remover ${item.label || "item"}`}
            onClick={() => onChange(items.filter((other) => other.id !== item.id))}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      ))}
      <Button
        type="button"
        variant="outline"
        className="min-h-11 justify-self-start"
        onClick={() => onChange([...items, { id: crypto.randomUUID(), label: "" }])}
      >
        <Plus className="mr-1 h-4 w-4" />
        {addLabel}
      </Button>
    </fieldset>
  )
}

/** Etiquetas do Histórico e checklist padrão do próprio mentor. */
export function FollowUpSettings() {
  const [settings, setSettings] = useState<Settings | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    fetch("/api/admin/mentor-settings")
      .then(async (res) => {
        if (!res.ok) throw new Error()
        setSettings((await res.json()).data)
      })
      .catch(() => setLoadError(true))
  }, [])

  async function save() {
    if (!settings) return
    setSaving(true)
    const clean = (items: Item[]) => items.filter((item) => item.label.trim())
    try {
      const res = await fetch("/api/admin/mentor-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          noteTags: clean(settings.noteTags),
          checklist: clean(settings.checklist),
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || "Erro ao salvar")
      setSettings(json.data)
      toast.success("Acompanhamento atualizado")
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erro ao salvar")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm">Meu Acompanhamento</CardTitle>
        <CardDescription>
          Vale para as suas próximas sessões. Registros já feitos não mudam.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-6">
        {settings ? (
          <>
            <ItemList
              title="Etiquetas do Histórico"
              hint="A primeira já vem marcada ao registrar."
              addLabel="Etiqueta"
              maxLength={40}
              items={settings.noteTags}
              onChange={(noteTags) => setSettings({ ...settings, noteTags })}
            />
            <ItemList
              title="Checklist padrão"
              hint="Cada sessão começa com estes itens."
              addLabel="Item"
              maxLength={200}
              items={settings.checklist}
              onChange={(checklist) => setSettings({ ...settings, checklist })}
            />
            <Button type="button" className="min-h-11" disabled={saving} onClick={() => void save()}>
              {saving ? (
                <Loader2 className="mr-1 h-4 w-4 animate-spin" />
              ) : (
                <Save className="mr-1 h-4 w-4" />
              )}
              Salvar
            </Button>
          </>
        ) : loadError ? (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar. Recarregue a página.
          </p>
        ) : (
          <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
        )}
      </CardContent>
    </Card>
  )
}
