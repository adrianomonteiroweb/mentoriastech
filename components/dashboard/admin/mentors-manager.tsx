"use client"

import { useCallback, useEffect, useState } from "react"
import { Loader2, Pencil, Plus, UserX } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { AvatarUploader } from "@/components/dashboard/mentor/avatar-uploader"
import type { MentorAccount } from "@/lib/db/mentor-accounts"

function initialsOf(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .toUpperCase()
    .slice(0, 2)
}

async function sendJson(url: string, method: string, body: unknown) {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error || "Erro ao salvar")
  return json
}

export function MentorsManager({ currentUserId }: { currentUserId: string }) {
  const [mentors, setMentors] = useState<MentorAccount[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const [createOpen, setCreateOpen] = useState(false)
  const [editing, setEditing] = useState<MentorAccount | null>(null)
  const [deactivating, setDeactivating] = useState<MentorAccount | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/admin/mentors")
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Erro ao carregar mentores")
      setMentors(json.data || [])
      setError("")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao carregar mentores")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function confirmDeactivate() {
    if (!deactivating) return
    try {
      await sendJson(`/api/admin/mentors/${deactivating.id}`, "PATCH", { active: false })
      setDeactivating(null)
      await load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao desativar")
      setDeactivating(null)
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          Mentores acessam o painel em /admin vendo apenas os próprios horários, agenda e mentorados.
        </p>
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="mr-1 h-4 w-4" />
          Novo mentor
        </Button>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : mentors.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">Nenhum mentor cadastrado.</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {mentors.map((mentor) => {
            const isSelf = mentor.id === currentUserId
            return (
              <li key={mentor.id} className="flex gap-3 rounded-xl border border-border bg-card p-4">
                <Avatar className="h-12 w-12">
                  {mentor.avatar_url ? (
                    <AvatarImage src={mentor.avatar_url} alt={mentor.name} className="object-cover" />
                  ) : null}
                  <AvatarFallback>{initialsOf(mentor.name)}</AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-medium">{mentor.name}</span>
                    <Badge variant={mentor.role === "admin" ? "default" : "secondary"}>
                      {mentor.role === "admin" ? "Admin" : "Mentor"}
                    </Badge>
                  </div>
                  <span className="truncate text-xs text-muted-foreground">{mentor.email}</span>
                  <span className="text-xs text-muted-foreground">
                    {mentor.topics_count} tema(s) ativo(s) · {mentor.bookings_count} agendamento(s)
                  </span>
                  {!mentor.avatar_url && (
                    <span className="text-xs text-amber-500">Sem foto: aparece com iniciais na home.</span>
                  )}
                </div>
                {!isSelf && mentor.role === "mentor" && (
                  <div className="flex flex-col gap-1">
                    <Button size="icon" variant="ghost" onClick={() => setEditing(mentor)} title="Editar">
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-destructive"
                      onClick={() => setDeactivating(mentor)}
                      title="Desativar"
                    >
                      <UserX className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      <CreateMentorDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        onCreated={async () => {
          setCreateOpen(false)
          await load()
        }}
      />

      {editing && (
        <EditMentorDialog
          mentor={editing}
          onClose={() => setEditing(null)}
          onSaved={async () => {
            setEditing(null)
            await load()
          }}
        />
      )}

      <AlertDialog open={!!deactivating} onOpenChange={(open) => !open && setDeactivating(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Desativar {deactivating?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              A pessoa perde o acesso ao painel e seus temas, horários e mentorias pagas saem do ar.
              O histórico de agendamentos é mantido. Você pode reativar criando o mentor de novo com o
              mesmo email.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDeactivate}>Desativar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function CreateMentorDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: () => void | Promise<void>
}) {
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!open) {
      setFullName("")
      setEmail("")
      setPassword("")
      setError("")
    }
  }, [open])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError("")
    try {
      await sendJson("/api/admin/mentors", "POST", {
        full_name: fullName,
        email,
        ...(password ? { password } : {}),
      })
      await onCreated()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar mentor")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Novo mentor</DialogTitle>
            <DialogDescription>
              Se o email já for de um mentorado, a conta é promovida a mentor. Envie a senha inicial à
              pessoa por um canal seguro; ela pode trocá-la em Configurações.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="mentor-name">Nome</Label>
            <Input id="mentor-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="mentor-email">Email</Label>
            <Input id="mentor-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="mentor-password">Senha inicial</Label>
            <Input
              id="mentor-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              placeholder="Mínimo 8 caracteres"
              autoComplete="new-password"
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Criar mentor
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EditMentorDialog({
  mentor,
  onClose,
  onSaved,
}: {
  mentor: MentorAccount
  onClose: () => void
  onSaved: () => void | Promise<void>
}) {
  const [fullName, setFullName] = useState(mentor.name)
  const [bio, setBio] = useState(mentor.bio || "")
  const [linkedinUrl, setLinkedinUrl] = useState(mentor.linkedin_url || "")
  const [password, setPassword] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError("")
    try {
      await sendJson(`/api/admin/mentors/${mentor.id}`, "PATCH", {
        full_name: fullName,
        bio,
        linkedin_url: linkedinUrl,
        ...(password ? { password } : {}),
      })
      await onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Editar mentor</DialogTitle>
            <DialogDescription>{mentor.email}</DialogDescription>
          </DialogHeader>
          <AvatarUploader name={fullName} avatarUrl={mentor.avatar_url} profileId={mentor.id} />
          <div className="flex flex-col gap-2">
            <Label htmlFor="edit-name">Nome</Label>
            <Input id="edit-name" value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="edit-bio">Bio</Label>
            <Textarea id="edit-bio" value={bio} maxLength={500} rows={3} onChange={(e) => setBio(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="edit-linkedin">LinkedIn</Label>
            <Input id="edit-linkedin" type="url" value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="edit-password">Nova senha (opcional)</Label>
            <Input
              id="edit-password"
              type="password"
              value={password}
              minLength={8}
              autoComplete="new-password"
              placeholder="Deixe em branco para manter"
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
              Salvar
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
