"use client"

import { useEffect, useState } from "react"
import { format } from "date-fns"
import { Plus, X } from "lucide-react"
import {
  BookedSessionsWarning, formatAgendaDate, type BookedSession,
} from "@/components/dashboard/admin/booked-sessions-warning"
import { useMentorFilter } from "@/components/dashboard/admin/mentor-filter"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"

type Holiday = {
  id: string
  name: string
  next_date: string
  repeats_yearly: boolean
  released: boolean
}

function AddHolidayDialog({ onSaved }: { onSaved: () => void }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState("")
  const [date, setDate] = useState("")
  const [repeatsYearly, setRepeatsYearly] = useState(true)
  const [booked, setBooked] = useState<BookedSession[]>([])
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  function handleOpen(isOpen: boolean) {
    setOpen(isOpen)
    if (!isOpen) return
    setName("")
    setDate("")
    setRepeatsYearly(true)
    setBooked([])
    setError("")
  }

  async function handleSubmit(confirm: boolean) {
    setSubmitting(true)
    setError("")
    try {
      const res = await fetch("/api/admin/holidays", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, date, repeats_yearly: repeatsYearly, confirm }),
      })
      const json = await res.json().catch(() => ({}))
      if (res.status === 409 && json.code === "has_bookings") {
        setBooked(json.bookings || [])
        return
      }
      if (!res.ok) {
        setError(json.error || "Erro ao salvar o feriado")
        return
      }
      setOpen(false)
      onSaved()
    } catch {
      setError("Erro ao salvar o feriado. Verifique sua conexão.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <Plus className="mr-1 h-4 w-4" /> Adicionar feriado
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Adicionar feriado</DialogTitle>
          <DialogDescription>
            Bloqueia o dia inteiro para todos os mentores. Cada um pode escolher atender mesmo assim.
          </DialogDescription>
        </DialogHeader>

        {booked.length > 0 ? (
          <BookedSessionsWarning
            sessions={booked}
            showMentor
            confirmLabel="Salvar mesmo assim"
            error={error}
            submitting={submitting}
            onBack={() => setBooked([])}
            onConfirm={() => handleSubmit(true)}
          />
        ) : (
          <form
            className="flex flex-col gap-4 pt-2"
            onSubmit={(e) => {
              e.preventDefault()
              handleSubmit(false)
            }}
          >
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="holiday-name">Nome</Label>
              <Input
                id="holiday-name"
                maxLength={100}
                placeholder="ex: Natal"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="holiday-date">Data</Label>
              <Input
                id="holiday-date"
                type="date"
                min={format(new Date(), "yyyy-MM-dd")}
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="flex items-start gap-2">
              <Checkbox
                id="holiday-repeats"
                className="mt-0.5"
                checked={repeatsYearly}
                onCheckedChange={(checked) => setRepeatsYearly(checked === true)}
              />
              <div className="flex flex-col gap-1">
                <Label htmlFor="holiday-repeats">Repete todo ano</Label>
                <p className="text-sm text-muted-foreground">
                  Desmarque se a data muda a cada ano, como o Carnaval.
                </p>
              </div>
            </div>

            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

            <Button type="submit" disabled={submitting || !name.trim() || !date}>
              {submitting ? "Salvando..." : "Salvar"}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** Feriados do admin, com a escolha de cada mentor de atender ou não. */
export function Holidays() {
  const { mentorId, buildUrl } = useMentorFilter()
  const [holidays, setHolidays] = useState<Holiday[]>([])
  const [canManage, setCanManage] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [savingId, setSavingId] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  const reload = () => setVersion((current) => current + 1)

  useEffect(() => {
    // Trocar de mentor no meio da carga não pode mostrar as escolhas do anterior.
    let active = true
    setLoading(true)
    setError("")
    fetch(buildUrl("/api/admin/holidays"))
      .then(async (res) => {
        if (!res.ok) throw new Error()
        const json = await res.json()
        if (!active) return
        setHolidays(json.data || [])
        setCanManage(Boolean(json.can_manage))
      })
      .catch(() => {
        if (!active) return
        setHolidays([])
        setError("Não foi possível carregar os feriados.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [mentorId, version])

  async function save(id: string, url: string, init: RequestInit) {
    setSavingId(id)
    setError("")
    try {
      const res = await fetch(url, init)
      if (!res.ok) {
        const json = await res.json().catch(() => ({}))
        setError(json.error || "Erro ao salvar. Tente novamente.")
        return
      }
      reload()
    } catch {
      setError("Erro ao salvar. Verifique sua conexão.")
    } finally {
      setSavingId(null)
    }
  }

  function handleRelease(holiday: Holiday, released: boolean) {
    return save(holiday.id, buildUrl(`/api/admin/holidays/${holiday.id}/release`), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ released }),
    })
  }

  function handleRemove(holiday: Holiday) {
    if (!confirm(`Remover "${holiday.name}"? Os horários voltam a aparecer para todos os mentores.`)) {
      return
    }
    return save(holiday.id, `/api/admin/holidays/${holiday.id}`, { method: "DELETE" })
  }

  return (
    <section aria-labelledby="holidays-title" className="flex flex-col gap-3 rounded-md border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="holidays-title" className="text-sm font-medium">Feriados</h3>
        {canManage && <AddHolidayDialog onSaved={reload} />}
      </div>
      <p className="text-sm text-muted-foreground">
        {mentorId
          ? "Ligue a chave nos feriados em que o mentor selecionado vai atender."
          : "Ligue a chave nos feriados em que você vai atender."}{" "}
        A escolha vale só para a data mostrada.
      </p>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {loading && holidays.length === 0 ? (
        <Skeleton className="h-10 w-full" />
      ) : holidays.length === 0 ? (
        !error && <p className="text-sm text-muted-foreground">Nenhum feriado cadastrado.</p>
      ) : (
        <ul className="flex max-h-80 flex-col gap-1.5 overflow-y-auto">
          {holidays.map((holiday) => {
            const busy = loading || savingId !== null
            return (
              <li
                key={holiday.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/30 px-3 py-1.5"
              >
                <div className="flex min-w-0 flex-col">
                  <span className="break-words text-sm font-medium">{holiday.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {formatAgendaDate(holiday.next_date)} ·{" "}
                    {holiday.repeats_yearly ? "Todo ano" : "Só nesta data"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    aria-label={`Atender em ${holiday.name}, ${formatAgendaDate(holiday.next_date)}`}
                    checked={holiday.released}
                    disabled={busy}
                    onCheckedChange={(checked) => handleRelease(holiday, checked)}
                  />
                  <span className="text-sm">
                    {holiday.released ? "Vai atender" : "Sem atendimento"}
                  </span>
                  {canManage && (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Remover o feriado ${holiday.name}`}
                      disabled={busy}
                      onClick={() => handleRemove(holiday)}
                    >
                      <X className="h-4 w-4 text-destructive" />
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
