"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { formatPlaceName } from "@/lib/groups/place-format"
import { requestJson, type AdminEvent, type AdminPlace } from "./shared"

type Values = Pick<
  AdminEvent,
  "title" | "description" | "format" | "date" | "time" | "meeting_url"
> & { place_id: string | null } & Record<"duration_minutes" | "min_participants" | "max_participants" | "repeat_weeks", number | string>

const EMPTY: Values = {
  title: "",
  description: "",
  format: "online",
  date: "",
  time: "19:00",
  duration_minutes: 60,
  min_participants: 3,
  max_participants: 10,
  place_id: null,
  meeting_url: "",
  repeat_weeks: 1,
}

function toValues(event: AdminEvent): Values {
  const {
    title, description, format, date, time, duration_minutes, min_participants, max_participants,
    place, meeting_url,
  } = event
  return {
    title, description, format, date, time, duration_minutes, min_participants, max_participants,
    place_id: place?.id ?? null, meeting_url, repeat_weeks: 1,
  }
}

/** Valor da opção "A definir": o Select não aceita texto vazio. */
const NO_PLACE = "none"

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
  const [places, setPlaces] = useState<AdminPlace[] | null>(null)
  const [placesError, setPlacesError] = useState("")
  const isOnline = values.format === "online"

  useEffect(() => {
    requestJson<{ data: AdminPlace[] }>("/api/admin/groups/places")
      .then(({ data }) => setPlaces(data))
      .catch((failure: Error) => setPlacesError(failure.message))
  }, [])

  // O local atual continua na lista mesmo depois de arquivado.
  const placeOptions = places?.filter((place) => !place.isArchived || place.id === event?.place?.id)
    ?? (event?.place ? [event.place] : [])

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
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="event-form-place">Local</Label>
          <Select
            value={values.place_id ?? NO_PLACE}
            onValueChange={(value) => set("place_id", value === NO_PLACE ? null : value)}
          >
            <SelectTrigger id="event-form-place" aria-describedby="event-form-place-hint"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_PLACE}>A definir</SelectItem>
              {placeOptions.map((place) => (
                <SelectItem key={place.id} value={place.id}>{formatPlaceName(place)}, {place.neighborhood}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <p id="event-form-place-hint" className="text-sm text-muted-foreground">
            {values.place_id
              ? "O local aparece no site. Trocar depois avisa quem fez check-in."
              : "O check-in só abre com o local definido. Sem local até 1 hora antes, o evento é cancelado."}{" "}
            Os locais são cadastrados pelo admin em Grupos.
          </p>
          {placesError && (
            <p role="alert" className="text-sm font-semibold text-destructive">
              Não foi possível carregar os locais. {placesError}
            </p>
          )}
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
