"use client"

import { useCallback, useEffect, useState } from "react"
import { Check, Pencil, Plus, Trash2 } from "lucide-react"
import { toast } from "sonner"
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
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!track) {
      setError("Escolha a frente do tema")
      return
    }
    setSaving(true)
    setError("")
    try {
      await send(
        topic ? `/api/admin/topics/${topic.id}` : "/api/admin/topics",
        topic ? "PUT" : "POST",
        { name, description, track },
      )
      onSaved()
    } catch (err) {
      setError((err as Error).message)
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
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
