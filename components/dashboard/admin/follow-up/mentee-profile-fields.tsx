"use client"

import { useState } from "react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type {
  BookingWithRelations,
  CareerStatus,
  OriginCategory,
  Seniority,
} from "@/lib/types/database"

const CAREER_STATUS_LABELS: Record<CareerStatus, string> = {
  seeking: "Buscando oportunidade",
  interning: "Estagiando",
  employed: "Empregado",
  student: "Estudante",
  other: "Outro",
}

const SENIORITY_LABELS: Record<Seniority, string> = {
  junior: "Júnior",
  mid: "Pleno",
  senior: "Sênior",
  undefined: "Indefinido",
}

const ORIGIN_LABELS: Record<OriginCategory, string> = {
  linkedin: "LinkedIn",
  google: "Pesquisa no Google",
  ia: "IA (ChatGPT, Gemini, etc.)",
  indicacao: "Indicação",
  palestra: "Palestra",
  instagram: "Instagram",
  evento: "Evento",
}

function ProfileSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: Record<string, string>
  onChange: (value: string | null) => void
}) {
  const [current, setCurrent] = useState(value || "none")
  return (
    <div className="grid gap-1.5">
      <Label>{label}</Label>
      <Select
        value={current}
        onValueChange={(next) => {
          setCurrent(next)
          onChange(next === "none" ? null : next)
        }}
      >
        <SelectTrigger className="h-11" aria-label={label}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">Não informado</SelectItem>
          {Object.entries(options).map(([key, text]) => (
            <SelectItem key={key} value={key}>
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}

function ProfileInput({
  id,
  label,
  value,
  placeholder,
  onSave,
}: {
  id: string
  label: string
  value: string
  placeholder: string
  onSave: (value: string | null) => void
}) {
  const [text, setText] = useState(value)
  const [saved, setSaved] = useState(value)
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        value={text}
        placeholder={placeholder}
        className="h-11 text-base"
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (text.trim() === saved) return
          setSaved(text.trim())
          onSave(text.trim() || null)
        }}
      />
    </div>
  )
}

/** Perfil e origem do mentorado. Cada campo salva sozinho ao mudar. */
export function MenteeProfileFields({
  booking,
  onSave,
}: {
  booking: BookingWithRelations
  onSave: (body: Record<string, unknown>) => Promise<boolean>
}) {
  const profile = booking.profiles
  const saveProfile = (field: string) => (value: string | null) =>
    void onSave({ mentee_profile_update: { [field]: value } })
  // A origem fica no cadastro e também na mentoria.
  const saveOrigin = (field: string) => (value: string | null) =>
    void onSave({ [field]: value, mentee_profile_update: { [field]: value } })

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <ProfileSelect
        label="Status profissional"
        value={profile?.career_status ?? ""}
        options={CAREER_STATUS_LABELS}
        onChange={saveProfile("career_status")}
      />
      <ProfileSelect
        label="Senioridade"
        value={profile?.seniority ?? ""}
        options={SENIORITY_LABELS}
        onChange={saveProfile("seniority")}
      />
      <ProfileInput
        id="follow-up-career-focus"
        label="Foco de carreira"
        value={profile?.career_focus ?? ""}
        placeholder="Ex.: Backend Java, Dados, RPA"
        onSave={saveProfile("career_focus")}
      />
      <ProfileSelect
        label="Como conheceu?"
        value={booking.origin_category || profile?.origin_category || ""}
        options={ORIGIN_LABELS}
        onChange={saveOrigin("origin_category")}
      />
      <ProfileInput
        id="follow-up-origin-description"
        label="Detalhes da origem"
        value={booking.origin_description || profile?.origin_description || ""}
        placeholder="Ex.: evento, post, quem indicou"
        onSave={saveOrigin("origin_description")}
      />
    </div>
  )
}
