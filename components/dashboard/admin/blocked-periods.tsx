"use client"

import { useEffect, useState } from "react"
import { format } from "date-fns"
import { ptBR } from "date-fns/locale"
import { CalendarOff, X } from "lucide-react"
import { useMentorFilter } from "@/components/dashboard/admin/mentor-filter"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Calendar } from "@/components/ui/calendar"
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"

type BlockedPeriod = {
  id: string
  start_date: string
  end_date: string
  reason: string | null
}

type BookedSession = {
  id: string
  name: string
  session_date: string
  start_time: string | null
}

type Mode = "day" | "days" | "range"

/** Data local em "YYYY-MM-DD" (toISOString trocaria o dia à noite no Brasil). */
const toDateString = (date: Date) => format(date, "yyyy-MM-dd")

const formatDate = (date: string) =>
  format(new Date(`${date}T12:00:00`), "EEE, dd/MM/yyyy", { locale: ptBR })

const formatPeriod = (period: { start_date: string; end_date: string }) =>
  period.start_date === period.end_date
    ? formatDate(period.start_date)
    : `${formatDate(period.start_date)} até ${formatDate(period.end_date)}`

function BlockDaysDialog({ onSaved }: { onSaved: () => void }) {
  const { mentorId, buildUrl } = useMentorFilter()
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<Mode>("day")
  const [day, setDay] = useState("")
  const [days, setDays] = useState<Date[]>([])
  const [startDate, setStartDate] = useState("")
  const [endDate, setEndDate] = useState("")
  const [reason, setReason] = useState("")
  const [booked, setBooked] = useState<BookedSession[]>([])
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)

  const today = toDateString(new Date())
  const invalidRange = Boolean(startDate && endDate && endDate < startDate)

  function handleOpen(isOpen: boolean) {
    setOpen(isOpen)
    if (!isOpen) return
    setMode("day")
    setDay("")
    setDays([])
    setStartDate("")
    setEndDate("")
    setReason("")
    setBooked([])
    setError("")
  }

  function getPeriods() {
    if (mode === "day") return day ? [{ start_date: day, end_date: day }] : []
    if (mode === "days") {
      return days
        .map(toDateString)
        .sort()
        .map((date) => ({ start_date: date, end_date: date }))
    }
    return startDate && endDate && !invalidRange
      ? [{ start_date: startDate, end_date: endDate }]
      : []
  }

  const periods = getPeriods()

  async function handleSubmit(confirm: boolean) {
    setSubmitting(true)
    setError("")
    try {
      const res = await fetch(buildUrl("/api/admin/blocked-periods"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ periods, reason: reason || undefined, confirm }),
      })
      const json = await res.json().catch(() => ({}))
      if (res.status === 409 && json.code === "has_bookings") {
        setBooked(json.bookings || [])
        return
      }
      if (!res.ok) {
        setError(json.error || "Erro ao bloquear os dias")
        return
      }
      setOpen(false)
      onSaved()
    } catch {
      setError("Erro ao bloquear os dias. Verifique sua conexão.")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          <CalendarOff className="mr-1 h-4 w-4" /> Bloquear dias
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Bloquear dias</DialogTitle>
          <DialogDescription>
            {mentorId
              ? "Nenhum horário do mentor selecionado aparece na agenda nesses dias."
              : "Nenhum horário seu aparece na agenda nesses dias."}
          </DialogDescription>
        </DialogHeader>

        {booked.length > 0 ? (
          <div className="flex flex-col gap-4 pt-2">
            <Alert>
              <AlertTitle>
                {booked.length === 1
                  ? "Já há 1 mentoria marcada"
                  : `Já há ${booked.length} mentorias marcadas`}
              </AlertTitle>
              <AlertDescription>
                Elas serão mantidas. O bloqueio só impede novas solicitações. Para remarcar ou
                cancelar, use Agendamentos.
              </AlertDescription>
            </Alert>
            <ul className="flex max-h-48 flex-col gap-1.5 overflow-y-auto">
              {booked.map((session) => (
                <li key={session.id} className="rounded-md border border-border px-3 py-2 text-sm">
                  <span className="font-medium">{session.name}</span>
                  <span className="block text-muted-foreground">
                    {formatDate(session.session_date)}
                    {session.start_time && ` às ${session.start_time}`}
                  </span>
                </li>
              ))}
            </ul>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" disabled={submitting} onClick={() => setBooked([])}>
                Voltar
              </Button>
              <Button disabled={submitting} onClick={() => handleSubmit(true)}>
                {submitting ? "Salvando..." : "Bloquear mesmo assim"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4 pt-2">
            <Tabs
              value={mode}
              onValueChange={(value) => {
                setMode(value as Mode)
                setError("")
              }}
            >
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="day">Um dia</TabsTrigger>
                <TabsTrigger value="days">Vários dias</TabsTrigger>
                <TabsTrigger value="range">Período</TabsTrigger>
              </TabsList>

              <TabsContent value="day" className="flex flex-col gap-1.5 pt-2">
                <Label htmlFor="block-day">Dia</Label>
                <Input
                  id="block-day"
                  type="date"
                  min={today}
                  value={day}
                  onChange={(e) => setDay(e.target.value)}
                />
              </TabsContent>

              <TabsContent value="days" className="flex flex-col items-center gap-1.5 pt-2">
                <Calendar
                  mode="multiple"
                  locale={ptBR}
                  max={60}
                  selected={days}
                  onSelect={(selected) => setDays(selected ?? [])}
                  disabled={{ before: new Date() }}
                />
                <p aria-live="polite" className="text-sm text-muted-foreground">
                  {days.length === 0
                    ? "Toque nos dias que quer bloquear."
                    : `${days.length} ${days.length === 1 ? "dia escolhido" : "dias escolhidos"}`}
                </p>
              </TabsContent>

              <TabsContent value="range" className="flex flex-col gap-1.5 pt-2">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="block-start">Data inicial</Label>
                    <Input
                      id="block-start"
                      type="date"
                      min={today}
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor="block-end">Data final</Label>
                    <Input
                      id="block-end"
                      type="date"
                      min={startDate || today}
                      value={endDate}
                      aria-invalid={invalidRange}
                      onChange={(e) => setEndDate(e.target.value)}
                    />
                  </div>
                </div>
                {invalidRange ? (
                  <p role="alert" className="text-sm text-destructive">
                    A data final precisa ser igual ou posterior à data inicial.
                  </p>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    A data inicial e a final também ficam bloqueadas.
                  </p>
                )}
              </TabsContent>
            </Tabs>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="block-reason">Motivo (opcional)</Label>
              <Input
                id="block-reason"
                maxLength={200}
                placeholder="ex: viagem, feriado..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
              <p className="text-sm text-muted-foreground">Os mentorados não veem o motivo.</p>
            </div>

            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

            <Button disabled={submitting || periods.length === 0} onClick={() => handleSubmit(false)}>
              {submitting ? "Salvando..." : "Bloquear"}
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** Dias inteiros bloqueados, valendo para todos os horários do mentor. */
export function BlockedPeriods() {
  const { mentorId, buildUrl } = useMentorFilter()
  const [periods, setPeriods] = useState<BlockedPeriod[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [removingId, setRemovingId] = useState<string | null>(null)
  const [version, setVersion] = useState(0)

  const reload = () => setVersion((current) => current + 1)

  useEffect(() => {
    // Trocar de mentor no meio da carga não pode mostrar os dados do anterior.
    let active = true
    setLoading(true)
    setError("")
    fetch(buildUrl("/api/admin/blocked-periods"))
      .then(async (res) => {
        if (!res.ok) throw new Error()
        const json = await res.json()
        if (active) setPeriods(json.data || [])
      })
      .catch(() => {
        if (!active) return
        setPeriods([])
        setError("Não foi possível carregar os dias bloqueados.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [mentorId, version])

  async function handleRemove(period: BlockedPeriod) {
    if (!confirm(`Desbloquear ${formatPeriod(period)}?`)) return
    setRemovingId(period.id)
    setError("")
    try {
      const res = await fetch(`/api/admin/blocked-periods/${period.id}`, { method: "DELETE" })
      if (!res.ok) {
        const json = await res.json().catch(() => ({}))
        setError(json.error || "Erro ao remover o bloqueio.")
        return
      }
      reload()
    } catch {
      setError("Erro ao remover o bloqueio.")
    } finally {
      setRemovingId(null)
    }
  }

  return (
    <section aria-labelledby="blocked-days-title" className="flex flex-col gap-3 rounded-md border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="blocked-days-title" className="text-sm font-medium">Dias bloqueados</h3>
        <BlockDaysDialog onSaved={reload} />
      </div>

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {loading ? (
        <Skeleton className="h-10 w-full" />
      ) : periods.length === 0 ? (
        !error && <p className="text-sm text-muted-foreground">Nenhum dia bloqueado.</p>
      ) : (
        <ul className="flex max-h-64 flex-col gap-1.5 overflow-y-auto">
          {periods.map((period) => (
            <li
              key={period.id}
              className="flex items-center justify-between gap-2 rounded-md border border-border bg-muted/30 px-3 py-1.5"
            >
              <div className="flex min-w-0 flex-col">
                <span className="text-sm font-medium">{formatPeriod(period)}</span>
                {period.reason && (
                  <span className="break-words text-sm text-muted-foreground">{period.reason}</span>
                )}
              </div>
              <Button
                size="sm"
                variant="ghost"
                aria-label={`Desbloquear ${formatPeriod(period)}`}
                disabled={removingId === period.id}
                onClick={() => handleRemove(period)}
              >
                <X className="h-4 w-4 text-destructive" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
