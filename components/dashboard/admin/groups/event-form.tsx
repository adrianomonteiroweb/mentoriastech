"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { requestJson, type AdminEvent } from "./shared"

type Values = Pick<
  AdminEvent,
  "title" | "description" | "format" | "date" | "time" | "neighborhood" | "address" | "meeting_url"
> & Record<"duration_minutes" | "min_participants" | "max_participants" | "repeat_weeks", number | string>

const EMPTY: Values = {
  title: "",
  description: "",
  format: "online",
  date: "",
  time: "19:00",
  duration_minutes: 60,
  min_participants: 3,
  max_participants: 10,
  neighborhood: "",
  address: "",
  meeting_url: "",
  repeat_weeks: 1,
}

function toValues(event: AdminEvent): Values {
  const {
    title, description, format, date, time, duration_minutes, min_participants, max_participants,
    neighborhood, address, meeting_url,
  } = event
  return {
    title, description, format, date, time, duration_minutes, min_participants, max_participants,
    neighborhood, address, meeting_url, repeat_weeks: 1,
  }
}

interface EventFormProps {
  groupId: string
  /** Sem evento, cria um novo. */
  event?: AdminEvent
  onSaved: (message: string) => void
  onCancel: () => void
}

export function EventForm({ groupId, event, onSaved, onCancel }: EventFormProps) {
  const [values, setValues] = useState<Values>(event ? toValues(event) : EMPTY)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  /** Com o check-in encerrado, só textos e local mudam. */
  const isLocked = event?.is_finalized ?? false
  const isOnline = values.format === "online"

  function set<K extends keyof Values>(key: K, value: Values[K]) {
    setValues((current) => ({ ...current, [key]: value }))
  }

  async function handleSubmit(submitted: React.FormEvent) {
    submitted.preventDefault()
    setSaving(true)
    setError("")
    try {
      const url = `/api/admin/groups/${groupId}/events`
      if (event) {
        const { repeat_weeks: _ignored, ...changes } = values
        await requestJson(`${url}/${event.id}`, "PUT", changes)
        onSaved("Evento atualizado")
      } else {
        const { data } = await requestJson<{ data: { ids: string[]; skipped_holidays: string[] } }>(
          url,
          "POST",
          values,
        )
        const created = data.ids.length === 1 ? "Evento criado" : `${data.ids.length} eventos criados`
        const skipped = data.skipped_holidays.map((date) => date.split("-").reverse().join("/")).join(", ")
        onSaved(skipped ? `${created}. Datas puladas por feriado: ${skipped}` : created)
      }
    } catch (failure) {
      setError((failure as Error).message)
    }
    setSaving(false)
  }

  function numberField(
    key: "duration_minutes" | "min_participants" | "max_participants" | "repeat_weeks",
    label: string,
    min: number,
    max: number,
  ) {
    return (
      <div className="flex flex-col gap-1.5">
        <Label htmlFor={`event-form-${key}`}>{label}</Label>
        <Input
          id={`event-form-${key}`}
          type="number"
          required
          min={min}
          max={max}
          disabled={isLocked}
          value={values[key]}
          onChange={(change) => set(key, change.target.value)}
        />
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="event-form-title">Tema</Label>
        <Input
          id="event-form-title"
          required
          maxLength={120}
          value={values.title}
          onChange={(change) => set("title", change.target.value)}
          placeholder="Ex.: Viagens e aeroportos"
        />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="event-form-description">Descrição (opcional)</Label>
        <Textarea
          id="event-form-description"
          maxLength={2000}
          rows={3}
          value={values.description}
          onChange={(change) => set("description", change.target.value)}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="event-form-date">Data</Label>
          <Input
            id="event-form-date"
            type="date"
            required
            disabled={isLocked}
            value={values.date}
            onChange={(change) => set("date", change.target.value)}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="event-form-time">Horário (Fortaleza)</Label>
          <Input
            id="event-form-time"
            type="time"
            required
            disabled={isLocked}
            value={values.time}
            onChange={(change) => set("time", change.target.value)}
          />
        </div>
        {numberField("duration_minutes", "Duração em minutos", 15, 480)}
        {!event && numberField("repeat_weeks", "Repetir por quantas semanas", 1, 12)}
        {numberField("min_participants", "Mínimo de participantes", 1, 1000)}
        {numberField("max_participants", "Máximo de participantes", 1, 1000)}
      </div>
      <p className="text-sm text-muted-foreground">
        {isLocked
          ? "O check-in já encerrou. Para mudar data, modalidade ou limites, cancele e crie outro evento."
          : event
            ? "Mudar data, horário ou modalidade zera os check-ins e avisa quem já tinha feito."
            : "Com 1 semana, cria um só evento. Cada repetição tem check-in próprio, e as que caem em feriado são puladas."}
      </p>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="event-form-format">Modalidade</Label>
        <Select
          value={values.format}
          disabled={isLocked}
          onValueChange={(value) => set("format", value as Values["format"])}
        >
          <SelectTrigger id="event-form-format"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="online">Online</SelectItem>
            <SelectItem value="in_person">Presencial em Fortaleza</SelectItem>
          </SelectContent>
        </Select>
        {isOnline && !isLocked && (
          <p className="text-sm text-muted-foreground">
            O link do Google Meet é criado quando o check-in encerrar.
          </p>
        )}
      </div>

      {isOnline && isLocked && (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="event-form-meeting">Link da reunião</Label>
          <Input
            id="event-form-meeting"
            type="url"
            value={values.meeting_url}
            onChange={(change) => set("meeting_url", change.target.value)}
            placeholder="https://meet.google.com/..."
          />
        </div>
      )}
      {!isOnline && (
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="event-form-neighborhood">Bairro</Label>
            <Input
              id="event-form-neighborhood"
              required
              maxLength={80}
              value={values.neighborhood}
              onChange={(change) => set("neighborhood", change.target.value)}
            />
            <p className="text-sm text-muted-foreground">Aparece no site.</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="event-form-address">Endereço completo</Label>
            <Input
              id="event-form-address"
              maxLength={300}
              value={values.address}
              onChange={(change) => set("address", change.target.value)}
            />
            <p className="text-sm text-muted-foreground">Só quem fez check-in vê.</p>
          </div>
        </div>
      )}

      {error && <p role="alert" className="text-sm font-semibold text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving}>
          {saving ? "Salvando..." : event ? "Salvar alterações" : "Criar evento"}
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>Voltar</Button>
      </div>
    </form>
  )
}
