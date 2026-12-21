"use client"

import { useEffect, useState } from "react"
import { Eye, EyeOff, Loader2, Pencil, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Textarea } from "@/components/ui/textarea"
import { MAX_NOTE_LENGTH, type FollowUpNote } from "@/lib/follow-up/config"
import type { FollowUpData } from "@/lib/follow-up/types"
import { cn } from "@/lib/utils"
import { formatSessionDate, type FollowUp } from "./use-follow-up"

interface NotesTabProps {
  data: FollowUpData
  notes: FollowUpNote[]
  followUp: FollowUp
  draft: string
  onDraftChange: (value: string) => void
  onRemove: (note: FollowUpNote) => void
}

function PrivateToggle({
  checked,
  onChange,
}: {
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-foreground">
      <Checkbox checked={checked} onCheckedChange={(value) => onChange(value === true)} />
      Só eu vejo
    </label>
  )
}

function NoteItem({
  note,
  onSave,
  onRemove,
}: {
  note: FollowUpNote
  onSave?: (input: { content: string; isPrivate: boolean }) => Promise<boolean>
  onRemove?: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [content, setContent] = useState(note.content)
  const [isPrivate, setIsPrivate] = useState(note.isPrivate)
  const [saving, setSaving] = useState(false)

  async function handleSave() {
    setSaving(true)
    if (await onSave?.({ content: content.trim(), isPrivate })) setEditing(false)
    setSaving(false)
  }

  if (editing) {
    return (
      <li className="grid gap-2 rounded-lg border border-primary p-3">
        <Textarea
          aria-label="Editar registro"
          value={content}
          maxLength={MAX_NOTE_LENGTH}
          onChange={(e) => setContent(e.target.value)}
          rows={3}
          className="text-base"
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          {note.isMine ? <PrivateToggle checked={isPrivate} onChange={setIsPrivate} /> : <span />}
          <div className="flex gap-2">
            <Button type="button" variant="ghost" className="min-h-11" onClick={() => setEditing(false)}>
              Cancelar
            </Button>
            <Button
              type="button"
              className="min-h-11"
              disabled={saving || !content.trim()}
              onClick={() => void handleSave()}
            >
              Salvar
            </Button>
          </div>
        </div>
      </li>
    )
  }

  return (
    <li className="flex items-start gap-2 rounded-lg border border-border bg-card py-2 pl-3 pr-1">
      <div className="min-w-0 flex-1 py-1">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
          {note.tagLabel}
          {note.isPrivate ? (
            <span className="flex items-center gap-1 font-normal text-muted-foreground">
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              Só você vê
            </span>
          ) : (
            <span title="O mentorado vê" className="text-muted-foreground">
              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only">O mentorado vê</span>
            </span>
          )}
        </p>
        <p className="mt-0.5 whitespace-pre-line break-words text-sm text-foreground">
          {note.content}
        </p>
      </div>
      {onSave && !note.isLegacy && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-11 w-11 shrink-0 text-muted-foreground"
          aria-label="Editar registro"
          onClick={() => {
            setContent(note.content)
            setIsPrivate(note.isPrivate)
            setEditing(true)
          }}
        >
          <Pencil className="h-4 w-4" />
        </Button>
      )}
      {onRemove && !note.isLegacy && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-11 w-11 shrink-0 text-muted-foreground hover:text-destructive"
          aria-label="Remover registro"
          onClick={onRemove}
        >
          <Trash2 className="h-4 w-4" />
        </Button>
      )}
    </li>
  )
}

export function NotesTab({ data, notes, followUp, draft, onDraftChange, onRemove }: NotesTabProps) {
  const [tagId, setTagId] = useState(data.noteTags[0]?.id ?? "")
  const [isPrivate, setIsPrivate] = useState(false)
  const [saving, setSaving] = useState(false)
  const pastSessions = data.otherSessions.filter((session) => session.notes.length > 0)

  useEffect(() => {
    if (!data.noteTags.some((tag) => tag.id === tagId)) setTagId(data.noteTags[0]?.id ?? "")
  }, [data.noteTags, tagId])

  async function register() {
    const content = draft.trim()
    if (!content || saving) return
    setSaving(true)
    // Se falhar, o texto continua no campo.
    if (await followUp.addNote({ content, tagId, isPrivate })) onDraftChange("")
    setSaving(false)
  }

  return (
    <div className="grid gap-5">
      <div className="grid gap-2">
        <Textarea
          aria-label="Novo registro"
          placeholder="O que o mentorado trouxe?"
          value={draft}
          maxLength={MAX_NOTE_LENGTH}
          onChange={(e) => onDraftChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void register()
          }}
          rows={3}
          className="text-base"
        />
        <div role="radiogroup" aria-label="Etiqueta" className="flex flex-wrap gap-2">
          {data.noteTags.map((tag) => (
            <button
              key={tag.id}
              type="button"
              role="radio"
              aria-checked={tag.id === tagId}
              onClick={() => setTagId(tag.id)}
              className={cn(
                "min-h-11 rounded-full border px-4 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                tag.id === tagId
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-foreground hover:border-primary/50",
              )}
            >
              {tag.label}
            </button>
          ))}
        </div>
        <div className="flex items-center justify-between gap-3">
          <PrivateToggle checked={isPrivate} onChange={setIsPrivate} />
          <Button
            type="button"
            className="min-h-11 px-6"
            disabled={saving || !draft.trim()}
            onClick={() => void register()}
          >
            {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
            Registrar
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          {isPrivate
            ? "Este registro não aparece para o mentorado."
            : "O mentorado lê este registro depois que a mentoria é concluída."}
        </p>
      </div>

      <section className="grid gap-2">
        <h3 className="text-sm font-semibold text-foreground">Esta sessão</h3>
        {notes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nada registrado ainda.</p>
        ) : (
          <ul className="grid gap-2">
            {[...notes].reverse().map((note) => (
              <NoteItem
                key={note.id}
                note={note}
                onSave={(input) => followUp.updateNote(note.id, input)}
                onRemove={() => onRemove(note)}
              />
            ))}
          </ul>
        )}
      </section>

      {pastSessions.map((session) => (
        <section key={session.id} className="grid gap-2">
          <h3 className="text-sm font-semibold text-muted-foreground">
            {[formatSessionDate(session.sessionDate), session.topicName].filter(Boolean).join(" · ")}
          </h3>
          <ul className="grid gap-2">
            {session.notes.map((note) => (
              <NoteItem key={note.id} note={note} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
