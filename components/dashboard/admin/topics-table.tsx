"use client"

import { useCallback, useEffect, useId, useState } from "react"
import { ArrowDown, ArrowUp, Check, Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { parseTopicExtras, type TopicExtra, type TopicExtraType } from "@/lib/booking/topic-extras"
import { useMentorFilter } from "@/components/dashboard/admin/mentor-filter"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import { TRACK_LABELS, type TopicTrack } from "@/lib/booking/topic-catalog"
import type { MentoringTopic } from "@/lib/types/database"
import { cn } from "@/lib/utils"

type CatalogTopic = MentoringTopic & { mentor_ids: string[] }
type Mentor = { id: string; name: string }

interface Catalog {
  can_manage: boolean
  mentors: Mentor[]
  data: CatalogTopic[]
}

async function send(url: string, method: string, body?: unknown) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (!res.ok) {
    const json = await res.json().catch(() => null)
    throw new Error(json?.error || "Não foi possível salvar")
  }
}

/**
 * Temas de mentoria. O admin cria o catálogo e marca quem atende cada tema; o
 * mentor só liga ou desliga os dele.
 */
export function TopicsTable() {
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [editing, setEditing] = useState<CatalogTopic | "new" | null>(null)
  const [removing, setRemoving] = useState<CatalogTopic | null>(null)
  const { mentorId: filteredMentorId } = useMentorFilter()

  const load = useCallback(async () => {
    setLoadError(false)
    try {
      const res = await fetch("/api/admin/topics")
      if (!res.ok) throw new Error()
      setCatalog(await res.json())
    } catch {
      setLoadError(true)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  function patchTopic(id: string, patch: (topic: CatalogTopic) => Partial<CatalogTopic>) {
    setCatalog((current) =>
      current && {
        ...current,
        data: current.data.map((t) => (t.id === id ? { ...t, ...patch(t) } : t)),
      },
    )
  }

  // Responde na hora; se o servidor recusar, recarrega o estado real.
  async function optimistic(change: () => void, request: () => Promise<void>) {
    change()
    try {
      await request()
    } catch (error) {
      toast.error((error as Error).message)
      void load()
    }
  }

  function toggleMentor(topic: CatalogTopic, mentorId: string) {
    const selected = !topic.mentor_ids.includes(mentorId)
    void optimistic(
      () =>
        patchTopic(topic.id, (t) => ({
          mentor_ids: selected
            ? [...t.mentor_ids, mentorId]
            : t.mentor_ids.filter((id) => id !== mentorId),
        })),
      () => send(`/api/admin/topics/${topic.id}/selection`, "PUT", { selected, mentor_id: mentorId }),
    )
  }

  function toggleActive(topic: CatalogTopic) {
    const is_active = !topic.is_active
    void optimistic(
      () => patchTopic(topic.id, () => ({ is_active })),
      () => send(`/api/admin/topics/${topic.id}`, "PUT", { is_active }),
    )
  }

  async function confirmRemoval() {
    if (!removing) return
    try {
      await send(`/api/admin/topics/${removing.id}`, "DELETE")
      toast.success("Tema removido")
    } catch (error) {
      toast.error((error as Error).message)
    }
    setRemoving(null)
    void load()
  }

  if (loadError) {
    return (
      <div role="alert" className="flex flex-col items-start gap-3 text-sm">
        Não foi possível carregar os temas.
        <Button variant="outline" onClick={() => void load()}>Tentar novamente</Button>
      </div>
    )
  }

  if (!catalog) {
    return (
      <div className="flex flex-col gap-3" role="status" aria-label="Carregando temas">
        {Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-24 w-full" />)}
      </div>
    )
  }

  const { can_manage: canManage, data: topics } = catalog
  const mentors = filteredMentorId
    ? catalog.mentors.filter((mentor) => mentor.id === filteredMentorId)
    : catalog.mentors

  return (
    <div className="flex max-w-4xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {canManage
            ? "Crie os temas e marque quem atende cada um. Sem mentor marcado, o tema não aparece no site."
            : "Ative os temas que você atende. Só eles aparecem no site com o seu nome."}
        </p>
        {canManage && (
          <Button onClick={() => setEditing("new")}>
            <Plus className="mr-1 h-4 w-4" aria-hidden="true" /> Novo tema
          </Button>
        )}
      </div>

      {topics.length === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">Nenhum tema cadastrado.</p>
      )}

      <ul className="divide-y divide-border rounded-lg border">
        {topics.map((topic) => (
          <li key={topic.id} className="flex flex-col gap-3 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className={cn("font-medium", !topic.is_active && "text-muted-foreground")}>
                    {topic.name}
                  </h3>
                  {topic.track && (
                    <Badge variant="outline" className="font-normal">
                      {TRACK_LABELS[topic.track].title}
                    </Badge>
                  )}
                </div>
                {topic.description && (
                  <p className="mt-1 text-sm text-muted-foreground">{topic.description}</p>
                )}
              </div>
              {!canManage && (
                <Switch
                  checked={topic.mentor_ids.length > 0}
                  onCheckedChange={() => toggleMentor(topic, mentors[0].id)}
                  aria-label={`Atender ${topic.name}`}
                />
              )}
            </div>

            {canManage && (
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div role="group" aria-label={`Mentores de ${topic.name}`} className="flex flex-wrap gap-2">
                  {mentors.map((mentor) => {
                    const selected = topic.mentor_ids.includes(mentor.id)
                    return (
                      <button
                        key={mentor.id}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => toggleMentor(topic, mentor.id)}
                        className={cn(
                          "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors",
                          selected
                            ? "border-primary bg-primary/10 font-medium text-foreground"
                            : "border-border text-muted-foreground hover:border-primary/50",
                        )}
                      >
                        {selected
                          ? <Check className="h-4 w-4 text-primary" aria-hidden="true" />
                          : <Plus className="h-4 w-4" aria-hidden="true" />}
                        {mentor.name}
                      </button>
                    )
                  })}
                </div>
                <div className="flex items-center gap-1">
                  <Label className="mr-2 flex items-center gap-2 text-sm font-normal text-muted-foreground">
                    <Switch
                      checked={topic.is_active}
                      onCheckedChange={() => toggleActive(topic)}
                      aria-label={`Tema ativo: ${topic.name}`}
                    />
                    {topic.is_active ? "Ativo" : "Inativo"}
                  </Label>
                  <Button size="icon" variant="ghost" onClick={() => setEditing(topic)} aria-label={`Editar ${topic.name}`}>
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => setRemoving(topic)} aria-label={`Remover ${topic.name}`}>
                    <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>

      {editing && (
        <TopicDialog
          topic={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            void load()
          }}
        />
      )}

      <AlertDialog open={Boolean(removing)} onOpenChange={(open) => !open && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover “{removing?.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              O tema sai do site e do painel para todos os mentores. As mentorias já feitas
              continuam com o nome dele no histórico.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmRemoval()}>Remover</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

const EXTRA_TYPE_LABELS: Record<TopicExtraType, string> = {
  text: "Texto curto",
  textarea: "Texto longo",
  link: "Link",
  select: "Seleção",
  file: "Arquivo",
}

function newExtra(): TopicExtra {
  return { id: crypto.randomUUID().slice(0, 8), label: "", type: "text", required: true }
}

function ExtraFieldEditor({
  extra,
  onChange,
  onMoveUp,
  onMoveDown,
  onRemove,
}: {
  extra: TopicExtra
  onChange: (patch: Partial<TopicExtra>) => void
  /** Ausente no primeiro (subir) e no último campo (descer) */
  onMoveUp?: () => void
  onMoveDown?: () => void
  onRemove: () => void
}) {
  const uid = useId()
  // Texto cru: a lista descarta linhas vazias, o que apagaria a linha recém-aberta.
  const [optionsText, setOptionsText] = useState(() => (extra.options ?? []).join("\n"))

  function changeOptions(text: string) {
    setOptionsText(text)
    onChange({
      options: text.split("\n").map((s) => s.trim()).filter(Boolean),
    })
  }

  return (
    <div role="group" aria-label={extra.label || "Novo campo"} className="flex flex-col gap-2 rounded-lg border p-3">
      <div className="flex items-center gap-2">
        <div className="flex flex-1 flex-col gap-2">
          <div className="flex gap-2">
            <Input
              aria-label="Rótulo do campo"
              placeholder="Rótulo"
              value={extra.label}
              maxLength={200}
              onChange={(e) => onChange({ label: e.target.value })}
              className="flex-1"
            />
            <Select value={extra.type} onValueChange={(v) => onChange({ type: v as TopicExtraType })}>
              <SelectTrigger className="w-36" aria-label="Tipo do campo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(EXTRA_TYPE_LABELS) as TopicExtraType[]).map((t) => (
                  <SelectItem key={t} value={t}>{EXTRA_TYPE_LABELS[t]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Input
            aria-label="Dica do campo (placeholder)"
            placeholder="Dica (opcional)"
            value={extra.placeholder ?? ""}
            maxLength={200}
            onChange={(e) => onChange({ placeholder: e.target.value || undefined })}
          />
          {extra.type === "select" && (
            <Textarea
              aria-label="Opções (uma por linha)"
              placeholder={"Opção 1\nOpção 2\nOpção 3"}
              rows={3}
              value={optionsText}
              onChange={(e) => changeOptions(e.target.value)}
            />
          )}
          {extra.type === "file" && (
            <Input
              aria-label="Tipos aceitos (ex: .pdf,application/pdf)"
              placeholder="Tipos aceitos (ex: .pdf)"
              value={extra.accept ?? ""}
              maxLength={200}
              onChange={(e) => onChange({ accept: e.target.value || undefined })}
            />
          )}
          <div className="flex items-center gap-2">
            <Switch
              id={`${uid}-req`}
              checked={extra.required !== false}
              onCheckedChange={(v) => onChange({ required: v })}
            />
            <Label htmlFor={`${uid}-req`} className="cursor-pointer text-sm font-normal">
              Obrigatório
            </Label>
          </div>
        </div>
        <div className="flex shrink-0 flex-col self-start">
          <Button type="button" size="icon" variant="ghost" onClick={onRemove} aria-label="Remover campo">
            <Trash2 className="h-4 w-4 text-destructive" aria-hidden="true" />
          </Button>
          <Button type="button" size="icon" variant="ghost" onClick={onMoveUp} disabled={!onMoveUp} aria-label="Subir campo">
            <ArrowUp className="h-4 w-4" aria-hidden="true" />
          </Button>
          <Button type="button" size="icon" variant="ghost" onClick={onMoveDown} disabled={!onMoveDown} aria-label="Descer campo">
            <ArrowDown className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </div>
    </div>
  )
}

function TopicDialog({
  topic,
  onClose,
  onSaved,
}: {
  topic: CatalogTopic | null
  onClose: () => void
  onSaved: () => void
}) {
  const [name, setName] = useState(topic?.name ?? "")
  const [description, setDescription] = useState(topic?.description ?? "")
  const [track, setTrack] = useState<TopicTrack | "">(topic?.track ?? "")
  const [requiresMaterials, setRequiresMaterials] = useState(topic?.requires_materials ?? true)
  const [extras, setExtras] = useState<TopicExtra[]>(() => parseTopicExtras(topic?.extras))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const uid = useId()

  function addExtra() {
    setExtras((prev) => [...prev, newExtra()])
  }

  function updateExtra(index: number, patch: Partial<TopicExtra>) {
    setExtras((prev) => prev.map((e, i) => (i === index ? { ...e, ...patch } : e)))
  }

  function removeExtra(index: number) {
    setExtras((prev) => prev.filter((_, i) => i !== index))
  }

  /** Troca o campo de lugar com o seguinte. */
  function swapWithNext(index: number) {
    setExtras((prev) => [
      ...prev.slice(0, index),
      prev[index + 1],
      prev[index],
      ...prev.slice(index + 2),
    ])
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!track) {
      setError("Escolha a frente do tema")
      return
    }
    for (const extra of extras) {
      if (!extra.label.trim()) {
        setError("Preencha o rótulo de todos os campos extras")
        return
      }
      if (extra.type === "select" && (!extra.options || extra.options.length < 2)) {
        setError(`O campo "${extra.label}" precisa de pelo menos 2 opções`)
        return
      }
    }
    setSaving(true)
    setError("")
    try {
      await send(
        topic ? `/api/admin/topics/${topic.id}` : "/api/admin/topics",
        topic ? "PUT" : "POST",
        {
          name,
          description,
          track,
          requires_materials: requiresMaterials,
          extras: extras.length > 0 ? extras : null,
        },
      )
      onSaved()
    } catch (err) {
      setError((err as Error).message)
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{topic ? "Editar tema" : "Novo tema"}</DialogTitle>
            <DialogDescription>
              {topic
                ? "A mudança vale para todos os mentores que atendem o tema."
                : "Depois de criar, marque quem atende."}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="topic-name">Nome</Label>
            <Input
              id="topic-name"
              required
              minLength={2}
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="topic-track">Frente</Label>
            <Select value={track} onValueChange={(value) => setTrack(value as TopicTrack)}>
              <SelectTrigger id="topic-track">
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(TRACK_LABELS) as TopicTrack[]).map((value) => (
                  <SelectItem key={value} value={value}>{TRACK_LABELS[value].title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="topic-desc">Descrição</Label>
            <Textarea
              id="topic-desc"
              rows={4}
              maxLength={600}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-3 rounded-lg border p-3">
            <Switch
              id={`${uid}-materials`}
              checked={requiresMaterials}
              onCheckedChange={setRequiresMaterials}
            />
            <Label htmlFor={`${uid}-materials`} className="cursor-pointer text-sm font-normal leading-snug">
              Pedir currículo e links na solicitação (etapa Materiais)
            </Label>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <Label className="text-sm">Campos extras do tema</Label>
              <Button type="button" size="sm" variant="outline" onClick={addExtra}>
                <Plus className="mr-1 h-3.5 w-3.5" aria-hidden="true" /> Adicionar campo
              </Button>
            </div>
            {extras.length === 0 && (
              <p className="text-sm text-muted-foreground">
                Sem campos extras. O mentorado não verá a etapa "Contexto".
              </p>
            )}
            {extras.map((extra, i) => (
              <ExtraFieldEditor
                key={extra.id}
                extra={extra}
                onChange={(patch) => updateExtra(i, patch)}
                onMoveUp={i > 0 ? () => swapWithNext(i - 1) : undefined}
                onMoveDown={i < extras.length - 1 ? () => swapWithNext(i) : undefined}
                onRemove={() => removeExtra(i)}
              />
            ))}
          </div>

          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Cancelar</Button>
            <Button type="submit" disabled={saving}>{saving ? "Salvando..." : "Salvar"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
