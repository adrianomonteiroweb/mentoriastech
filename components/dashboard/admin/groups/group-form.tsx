"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { GROUP_LANGUAGES, type GroupLanguage } from "@/lib/groups/options"
import type { GroupStatus } from "@/lib/groups/status"
import { GROUP_STATUS_LABELS, requestJson, type ResponsibleOption } from "./shared"

export interface GroupFormValues {
  name: string
  language: GroupLanguage | null
  description: string
  max_members: number | string
  status: GroupStatus
  whatsapp_invite_url: string
  responsible_id: string | null
}

const EMPTY: GroupFormValues = {
  name: "",
  language: null,
  description: "",
  max_members: 20,
  status: "draft",
  whatsapp_invite_url: "",
  responsible_id: null,
}

/** O Select não aceita valor vazio. */
const NONE = "none"

interface GroupFormProps {
  /** Sem id, cria um grupo novo. */
  groupId?: string
  initial?: GroupFormValues
  responsibles: ResponsibleOption[]
  /** Só o admin abre ou fecha o grupo e troca o responsável. */
  canManage: boolean
  onSaved: () => void
}

export function GroupForm({ groupId, initial = EMPTY, responsibles, canManage, onSaved }: GroupFormProps) {
  const [values, setValues] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  function set<K extends keyof GroupFormValues>(key: K, value: GroupFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }))
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError("")
    try {
      await requestJson(
        groupId ? `/api/admin/groups/${groupId}` : "/api/admin/groups",
        groupId ? "PUT" : "POST",
        values,
      )
      onSaved()
    } catch (failure) {
      setError((failure as Error).message)
    }
    setSaving(false)
  }

  return (
    <form onSubmit={handleSubmit} className="flex max-w-2xl flex-col gap-5">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="group-form-name">Nome</Label>
        <Input
          id="group-form-name"
          required
          maxLength={80}
          value={values.name}
          onChange={(event) => set("name", event.target.value)}
          placeholder="Ex.: Conversação em inglês"
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="group-form-language">Idioma</Label>
          <Select
            value={values.language ?? NONE}
            onValueChange={(value) => set("language", value === NONE ? null : (value as GroupLanguage))}
          >
            <SelectTrigger id="group-form-language"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(GROUP_LANGUAGES).map(([code, language]) => (
                <SelectItem key={code} value={code}>{language.name}</SelectItem>
              ))}
              <SelectItem value={NONE}>Outro assunto</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="group-form-max">Máximo de membros</Label>
          <Input
            id="group-form-max"
            type="number"
            required
            min={1}
            max={1000}
            value={values.max_members}
            onChange={(event) => set("max_members", event.target.value)}
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="group-form-description">Descrição</Label>
        <Textarea
          id="group-form-description"
          required
          maxLength={2000}
          rows={5}
          value={values.description}
          onChange={(event) => set("description", event.target.value)}
          aria-describedby="group-form-description-hint"
        />
        <p id="group-form-description-hint" className="text-sm text-muted-foreground">
          Aparece no site. Conte para quem é o grupo, o que acontece nele e com que frequência.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="group-form-invite">Convite do WhatsApp</Label>
        <Input
          id="group-form-invite"
          type="url"
          value={values.whatsapp_invite_url}
          onChange={(event) => set("whatsapp_invite_url", event.target.value)}
          placeholder="https://chat.whatsapp.com/..."
          aria-describedby="group-form-invite-hint"
        />
        <p id="group-form-invite-hint" className="text-sm text-muted-foreground">
          Só membros aprovados veem este link.
        </p>
      </div>

      {canManage && (
        <div className="grid gap-5 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="group-form-status">Situação</Label>
            <Select value={values.status} onValueChange={(value) => set("status", value as GroupStatus)}>
              <SelectTrigger id="group-form-status" aria-describedby="group-form-status-hint">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(GROUP_STATUS_LABELS).map(([value, label]) => (
                  <SelectItem key={value} value={value}>{label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p id="group-form-status-hint" className="text-sm text-muted-foreground">
              Rascunho e arquivado não aparecem no site. Fechado aparece, sem aceitar pedidos.
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="group-form-responsible">Responsável</Label>
            <Select
              value={values.responsible_id ?? NONE}
              onValueChange={(value) => set("responsible_id", value === NONE ? null : value)}
            >
              <SelectTrigger id="group-form-responsible"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>Só o admin</SelectItem>
                {responsibles.map((person) => (
                  <SelectItem key={person.id} value={person.id}>{person.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {error && <p role="alert" className="text-sm font-semibold text-destructive">{error}</p>}
      <Button type="submit" disabled={saving} className="self-start">
        {saving ? "Salvando..." : groupId ? "Salvar alterações" : "Criar grupo"}
      </Button>
    </form>
  )
}
