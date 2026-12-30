"use client"

import { useRef, useState } from "react"
import { CheckCircle2, FileUp } from "lucide-react"
import { isTopicExtraRequired, type TopicExtra } from "@/lib/booking/topic-extras"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Choice, ChoiceGroup } from "../choice-group"
import { StepHeading } from "../step-heading"
import { StepNavigation } from "../step-navigation"

interface ExtrasStepProps {
  extras: TopicExtra[]
  values: Record<string, string>
  /** Token de acesso ao rascunho para upload de arquivos */
  draftToken: string | null
  loading: boolean
  onChange: (patch: Record<string, string>) => void
  onNext: () => void
  onBack: () => void
}

const FIELD_CLASS = "h-12 rounded-xl text-base"
const MAX_DEFAULT_FILE_SIZE_MB = 4

function fieldId(extra: TopicExtra) {
  return `extras-${extra.id}`
}

function canGoNext(extras: TopicExtra[], values: Record<string, string>): boolean {
  return extras
    .filter((e) => isTopicExtraRequired(e))
    .every((e) => {
      const val = values[e.id]?.trim()
      return Boolean(val)
    })
}

function SelectField({
  extra,
  value,
  disabled,
  onChange,
}: {
  extra: TopicExtra
  value: string
  disabled: boolean
  onChange: (v: string) => void
}) {
  const options = extra.options ?? []
  if (options.length <= 5) {
    return (
      <ChoiceGroup label={extra.label} className="flex flex-col gap-2">
        {options.map((option, index) => {
          const selected = value === option
          return (
            <Choice
              key={option}
              selected={selected}
              tabbable={selected || (!value && index === 0)}
              disabled={disabled}
              onSelect={() => onChange(option)}
              className="py-3 font-medium leading-snug"
            >
              {option}
            </Choice>
          )
        })}
      </ChoiceGroup>
    )
  }

  return (
    <select
      id={fieldId(extra)}
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      className="h-12 w-full rounded-xl border border-input bg-background px-3 text-base focus:outline-none focus:ring-2 focus:ring-ring"
    >
      <option value="">Selecione...</option>
      {options.map((option) => (
        <option key={option} value={option}>
          {option}
        </option>
      ))}
    </select>
  )
}

function FileField({
  extra,
  value,
  draftToken,
  disabled,
  onChange,
}: {
  extra: TopicExtra
  value: string
  draftToken: string | null
  disabled: boolean
  onChange: (url: string) => void
}) {
  const fileInputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState("")
  const maxMb = extra.maxSizeMb ?? MAX_DEFAULT_FILE_SIZE_MB

  async function handleFile(file: File | undefined) {
    if (fileInputRef.current) fileInputRef.current.value = ""
    if (!file) return

    if (extra.accept) {
      const accepted = extra.accept
        .split(",")
        .map((s) => s.trim().toLowerCase())
      const ext = "." + file.name.split(".").pop()?.toLowerCase()
      const mime = file.type.toLowerCase()
      if (!accepted.some((a) => a === ext || a === mime || mime.startsWith(a.replace("*", "")))) {
        setError(`Formato não aceito. Use: ${extra.accept}`)
        return
      }
    }

    if (file.size > maxMb * 1024 * 1024) {
      setError(`Arquivo muito grande. Tamanho máximo: ${maxMb} MB.`)
      return
    }

    setError("")
    setUploading(true)
    try {
      const body = new FormData()
      body.set("fieldId", extra.id)
      body.set("file", file)
      const res = await fetch("/api/booking/draft/extras-file", {
        method: "POST",
        headers: draftToken ? { Authorization: `Bearer ${draftToken}` } : {},
        body,
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        setError(data?.error || "Erro ao enviar arquivo.")
        return
      }
      onChange(data.url)
    } catch {
      setError("Erro ao enviar arquivo.")
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      {value ? (
        <div className="flex min-h-14 items-center gap-3 rounded-xl border border-primary/40 bg-primary/5 px-4">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate text-base font-bold text-foreground">
            {value.split("/").pop() || "Arquivo enviado"}
          </span>
          <button
            type="button"
            disabled={disabled || uploading}
            onClick={() => onChange("")}
            className="min-h-11 px-2 font-bold text-primary underline decoration-2 underline-offset-4"
          >
            Trocar
          </button>
        </div>
      ) : (
        <label
          htmlFor={fieldId(extra)}
          className="flex min-h-16 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary bg-accent px-4 text-base font-medium text-primary focus-within:ring-2 focus-within:ring-ring hover:bg-primary/10"
        >
          <FileUp className="h-5 w-5" aria-hidden="true" />
          {uploading ? "Enviando..." : "Escolher arquivo"}
        </label>
      )}
      <input
        ref={fileInputRef}
        id={fieldId(extra)}
        type="file"
        accept={extra.accept}
        disabled={disabled || uploading}
        onChange={(e) => void handleFile(e.target.files?.[0])}
        className="sr-only"
      />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </div>
  )
}

export function ExtrasStep({
  extras,
  values,
  draftToken,
  loading,
  onChange,
  onNext,
  onBack,
}: ExtrasStepProps) {
  function set(id: string, value: string) {
    onChange({ ...values, [id]: value })
  }

  return (
    <div className="flex flex-col gap-5">
      <StepHeading
        title="Um pouco mais sobre você"
        description="Isso ajuda o mentor a se preparar para a conversa."
        elo="prancheta"
      />

      {extras.map((extra) => {
        const required = isTopicExtraRequired(extra)
        const value = values[extra.id] ?? ""

        return (
          <div key={extra.id} className="flex flex-col gap-1.5">
            <Label htmlFor={fieldId(extra)}>
              {extra.label}{" "}
              {!required && (
                <span className="font-normal text-muted-foreground">(opcional)</span>
              )}
            </Label>

            {extra.type === "select" && (
              <SelectField
                extra={extra}
                value={value}
                disabled={loading}
                onChange={(v) => set(extra.id, v)}
              />
            )}

            {extra.type === "text" && (
              <Input
                id={fieldId(extra)}
                type="text"
                maxLength={500}
                placeholder={extra.placeholder ?? ""}
                value={value}
                disabled={loading}
                onChange={(e) => set(extra.id, e.target.value)}
                className={FIELD_CLASS}
              />
            )}

            {extra.type === "textarea" && (
              <Textarea
                id={fieldId(extra)}
                rows={4}
                maxLength={2000}
                placeholder={extra.placeholder ?? ""}
                value={value}
                disabled={loading}
                onChange={(e) => set(extra.id, e.target.value)}
                className="rounded-xl text-base"
              />
            )}

            {extra.type === "link" && (
              <Input
                id={fieldId(extra)}
                type="text"
                inputMode="url"
                autoCapitalize="none"
                maxLength={500}
                placeholder={extra.placeholder ?? "https://"}
                value={value}
                disabled={loading}
                onChange={(e) => set(extra.id, e.target.value)}
                className={FIELD_CLASS}
              />
            )}

            {extra.type === "file" && (
              <FileField
                extra={extra}
                value={value}
                draftToken={draftToken}
                disabled={loading}
                onChange={(url) => set(extra.id, url)}
              />
            )}
          </div>
        )
      })}

      <StepNavigation
        onBack={onBack}
        onNext={onNext}
        canGoNext={canGoNext(extras, values)}
        isFirst={false}
        isLast={false}
        loading={loading}
        loadingLabel="Salvando..."
      />
    </div>
  )
}
