"use client"

import { useState, type FormEvent } from "react"
import { Loader2 } from "lucide-react"
import { TopicSelectItems } from "@/components/dashboard/admin/topic-select-items"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
  SelectItem,
} from "@/components/ui/select"
import type { MentoringTopic } from "@/lib/types/database"

interface NewSessionFormProps {
  menteeId: string
  topics: MentoringTopic[]
  onCreated: (bookingId: string) => void
  onCancel: () => void
}

function today() {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

/** Registra uma sessão que já aconteceu fora da agenda. */
export function NewSessionForm({ menteeId, topics, onCreated, onCancel }: NewSessionFormProps) {
  const [date, setDate] = useState(today)
  const [time, setTime] = useState("")
  const [topicId, setTopicId] = useState("none")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError("")
    try {
      const res = await fetch("/api/admin/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mentee_id: menteeId,
          session_date: date,
          start_time: time || undefined,
          topic_id: topicId === "none" ? "" : topicId,
          status: "completed",
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || "Erro ao criar sessão")
      onCreated(json.data.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao criar sessão")
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-3 rounded-lg border border-primary p-4">
      <p className="text-sm font-semibold">Nova sessão</p>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="grid gap-1.5">
          <Label htmlFor="new-session-date">Data</Label>
          <Input
            id="new-session-date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="h-11"
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="new-session-time">Horário</Label>
          <Input
            id="new-session-time"
            type="time"
            value={time}
            onChange={(e) => setTime(e.target.value)}
            className="h-11"
          />
        </div>
        <div className="grid gap-1.5">
          <Label>Tema</Label>
          <Select value={topicId} onValueChange={setTopicId}>
            <SelectTrigger className="h-11" aria-label="Tema">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">Sem tema</SelectItem>
              <TopicSelectItems topics={topics} />
            </SelectContent>
          </Select>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" className="min-h-11" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit" className="min-h-11" disabled={saving}>
          {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />}
          Criar e abrir acompanhamento
        </Button>
      </div>
    </form>
  )
}
