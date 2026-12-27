"use client"

import { useCallback, useEffect, useState } from "react"
import { Plus } from "lucide-react"
import { toast } from "sonner"
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { formatPlaceAddress, formatPlaceName } from "@/lib/groups/place-format"
import { requestJson, type AdminPlace } from "./shared"

const PLACES_URL = "/api/admin/groups/places"

/** Sem `id`, cria um novo: em branco ou a partir de outro. */
interface Draft {
  id?: string
  name: string
  meeting_point: string
  address: string
  neighborhood: string
  map_url: string
}

const EMPTY: Draft = { name: "", meeting_point: "", address: "", neighborhood: "", map_url: "" }

const toDraft = (place: AdminPlace): Draft => ({
  id: place.id,
  name: place.name,
  meeting_point: place.meetingPoint ?? "",
  address: place.address,
  neighborhood: place.neighborhood,
  map_url: place.mapUrl ?? "",
})

/** Cadastro dos locais dos eventos presenciais. Só para o admin. */
export function Places() {
  const [places, setPlaces] = useState<AdminPlace[] | null>(null)
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [deleting, setDeleting] = useState<AdminPlace | null>(null)

  const load = useCallback(async () => {
    setError("")
    try {
      setPlaces((await requestJson<{ data: AdminPlace[] }>(PLACES_URL)).data)
    } catch (failure) {
      setError((failure as Error).message)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function run(place: AdminPlace, message: string, method: string, body?: unknown) {
    setBusy(true)
    try {
      await requestJson(`${PLACES_URL}/${place.id}`, method, body)
      toast.success(message)
    } catch (failure) {
      toast.error((failure as Error).message)
    }
    await load()
    setBusy(false)
  }

  return (
    <section aria-labelledby="places-title" className="mt-10 flex max-w-4xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="places-title" className="text-xl font-semibold">Locais</h2>
          <p className="text-sm text-muted-foreground">Onde acontecem os eventos presenciais, em Fortaleza, CE.</p>
        </div>
        <Button onClick={() => setDraft(EMPTY)}>
          <Plus className="mr-1 h-4 w-4" aria-hidden="true" /> Novo local
        </Button>
      </div>

      {error ? (
        <div role="alert" className="flex flex-col items-start gap-3">
          {error}
          <Button variant="outline" onClick={() => void load()}>Tentar novamente</Button>
        </div>
      ) : !places ? (
        <p role="status" className="text-muted-foreground">Carregando locais...</p>
      ) : places.length === 0 ? (
        <p className="py-8 text-center text-muted-foreground">Nenhum local cadastrado.</p>
      ) : (
        <ul className="divide-y divide-border rounded-lg border">
          {places.map((place) => {
            const name = <span className="sr-only">: {formatPlaceName(place)}</span>
            return (
              <li key={place.id} className="flex flex-col gap-3 p-4">
                <div>
                  <h3 className="flex flex-wrap items-center gap-2 font-semibold">
                    {formatPlaceName(place)}
                    {place.isArchived && <Badge variant="outline">Arquivado</Badge>}
                  </h3>
                  <p className="text-sm text-muted-foreground">{formatPlaceAddress(place)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" disabled={busy} onClick={() => setDraft(toDraft(place))}>
                    Editar{name}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() => setDraft({ ...toDraft(place), id: undefined, meeting_point: "" })}
                  >
                    Duplicar{name}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={busy}
                    onClick={() =>
                      void run(place, place.isArchived ? "Local reativado" : "Local arquivado", "PATCH", {
                        archived: !place.isArchived,
                      })
                    }
                  >
                    {place.isArchived ? "Reativar" : "Arquivar"}{name}
                  </Button>
                  {!place.isUsed && (
                    <Button
                      variant="outline"
                      className="text-destructive"
                      disabled={busy}
                      onClick={() => setDeleting(place)}
                    >
                      Excluir{name}
                    </Button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      <p className="text-sm text-muted-foreground">
        Arquivar tira o local da lista de escolha e mantém os eventos dele. Só dá para excluir um local
        que nunca foi usado.
      </p>

      <Dialog open={draft !== null} onOpenChange={(open) => !open && setDraft(null)}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{draft?.id ? "Editar local" : "Novo local"}</DialogTitle>
            <DialogDescription>
              Tudo aqui aparece no site para qualquer visitante. Prefira lugares públicos, nunca a casa de alguém.
            </DialogDescription>
          </DialogHeader>
          {draft && (
            <PlaceForm
              initial={draft}
              onCancel={() => setDraft(null)}
              onSaved={() => {
                toast.success(draft.id ? "Local atualizado" : "Local criado")
                setDraft(null)
                void load()
              }}
            />
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir o local?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting && formatPlaceName(deleting)} será apagado para sempre.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Voltar</AlertDialogCancel>
            <AlertDialogAction onClick={() => deleting && void run(deleting, "Local excluído", "DELETE")}>
              Excluir para sempre
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}

const FIELDS: {
  key: Exclude<keyof Draft, "id">
  label: string
  placeholder: string
  maxLength: number
  optional?: boolean
  type?: string
  hint?: string
}[] = [
  { key: "name", label: "Nome do lugar", placeholder: "Ex.: Shopping Central", maxLength: 120 },
  {
    key: "meeting_point",
    label: "Ponto de encontro (opcional)",
    placeholder: "Ex.: praça de alimentação, 2º piso",
    maxLength: 120,
    optional: true,
  },
  { key: "address", label: "Endereço", placeholder: "Ex.: Rua Exemplo, 100", maxLength: 300 },
  { key: "neighborhood", label: "Bairro", placeholder: "Ex.: Aldeota", maxLength: 80 },
  {
    key: "map_url",
    label: "Link do mapa (opcional)",
    placeholder: "https://maps.app.goo.gl/...",
    maxLength: 500,
    optional: true,
    type: "url",
    hint: "Em branco, o site busca o endereço no Google Maps.",
  },
]

function PlaceForm({ initial, onSaved, onCancel }: { initial: Draft; onSaved: () => void; onCancel: () => void }) {
  const [values, setValues] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError("")
    const { id, ...body } = values
    try {
      await requestJson(id ? `${PLACES_URL}/${id}` : PLACES_URL, id ? "PUT" : "POST", body)
      onSaved()
    } catch (failure) {
      setError((failure as Error).message)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      {FIELDS.map(({ key, label, hint, optional, ...input }) => (
        <div key={key} className="flex flex-col gap-1.5">
          <Label htmlFor={`place-form-${key}`}>{label}</Label>
          <Input
            id={`place-form-${key}`}
            required={!optional}
            aria-describedby={hint && `place-form-${key}-hint`}
            value={values[key]}
            onChange={(change) => setValues((current) => ({ ...current, [key]: change.target.value }))}
            {...input}
          />
          {hint && <p id={`place-form-${key}-hint`} className="text-sm text-muted-foreground">{hint}</p>}
        </div>
      ))}
      {values.id && (
        <p className="text-sm text-muted-foreground">
          A mudança vale para todos os eventos deste local. Quem fez check-in nos próximos recebe um e-mail.
        </p>
      )}
      {error && <p role="alert" className="text-sm font-semibold text-destructive">{error}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={saving}>{saving ? "Salvando..." : "Salvar local"}</Button>
        <Button type="button" variant="outline" onClick={onCancel}>Voltar</Button>
      </div>
    </form>
  )
}
