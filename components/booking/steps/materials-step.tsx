"use client"

import { useRef, useState } from "react"
import { CheckCircle2, ChevronDown, FileUp } from "lucide-react"
import { MAX_MATERIALS_RESUME_SIZE } from "@/lib/booking/materials-rules"
import type { MaterialsState } from "@/lib/offline/booking-draft-store"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { StepHeading } from "../step-heading"
import { StepNavigation } from "../step-navigation"

interface MaterialsStepProps {
  materials: MaterialsState
  /** Currículos já enviados, só para quem está logado em Minhas Mentorias */
  savedResumes: { id: string; label: string }[]
  /** Prazo da reserva do horário, já formatado */
  holdLabel?: string
  loading: boolean
  onChange: (patch: Partial<MaterialsState>) => void
  onNext: () => void
  onBack: () => void
  onSaveForLater: () => void
}

const FIELD_CLASS = "h-12 rounded-xl text-base"
const OPTIONAL_LINKS = [
  { name: "github", label: "GitHub", placeholder: "github.com/seu-usuario" },
  { name: "portfolio", label: "Portfólio", placeholder: "seusite.com" },
] as const

export function MaterialsStep({
  materials,
  savedResumes,
  holdLabel,
  loading,
  onChange,
  onNext,
  onBack,
  onSaveForLater,
}: MaterialsStepProps) {
  const [error, setError] = useState("")
  const [changing, setChanging] = useState(false)
  const [showLinks, setShowLinks] = useState(Boolean(materials.github || materials.portfolio))
  const fileInputRef = useRef<HTMLInputElement>(null)

  const hasResume = Boolean(materials.file || materials.resumeId)
  const hasLinkedin = Boolean(materials.linkedin.trim())

  function handleFile(file: File | undefined) {
    if (fileInputRef.current) fileInputRef.current.value = ""
    if (!file) return
    if (!file.name.toLowerCase().endsWith(".pdf")) {
      setError("Envie o currículo em PDF.")
      return
    }
    if (file.size > MAX_MATERIALS_RESUME_SIZE) {
      setError("Currículo muito grande. Tamanho máximo: 4 MB.")
      return
    }
    setError("")
    setChanging(false)
    onChange({ file, fileUploaded: false, resumeId: null, resumeName: file.name })
  }

  return (
    <div className="flex flex-col gap-5">
      <StepHeading
        title="Seu currículo e LinkedIn"
        description="O mentor lê antes da conversa, para o tempo ser todo seu."
        elo="prancheta"
      />

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="materials-resume">Currículo (PDF, até 4 MB)</Label>
        {hasResume && !changing ? (
          <div className="flex min-h-14 items-center gap-3 rounded-xl border border-primary/40 bg-primary/5 px-4">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0 flex-1 truncate text-base font-bold text-foreground">
              {materials.resumeName || "Currículo enviado"}
            </span>
            <button
              type="button"
              onClick={() => setChanging(true)}
              disabled={loading}
              className="min-h-11 px-2 font-bold text-primary underline decoration-2 underline-offset-4"
            >
              Trocar
            </button>
          </div>
        ) : (
          <>
            {savedResumes.map((resume) => (
              <button
                key={resume.id}
                type="button"
                onClick={() => {
                  setError("")
                  setChanging(false)
                  onChange({
                    file: null,
                    fileUploaded: false,
                    resumeId: resume.id,
                    resumeName: resume.label,
                  })
                }}
                className="min-h-12 truncate rounded-xl border-2 border-input px-4 text-left text-sm font-medium text-foreground hover:border-primary/50"
              >
                Usar {resume.label}
              </button>
            ))}
            <label
              htmlFor="materials-resume"
              className="flex min-h-16 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary bg-accent px-4 text-base font-medium text-primary focus-within:ring-2 focus-within:ring-ring hover:bg-primary/10"
            >
              <FileUp className="h-5 w-5" aria-hidden="true" />
              Escolher PDF
            </label>
          </>
        )}
        <input
          ref={fileInputRef}
          id="materials-resume"
          type="file"
          accept="application/pdf,.pdf"
          disabled={loading}
          onChange={(e) => handleFile(e.target.files?.[0])}
          className="sr-only"
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="materials-linkedin">LinkedIn</Label>
        <Input
          id="materials-linkedin"
          type="text"
          inputMode="url"
          autoCapitalize="none"
          maxLength={500}
          placeholder="linkedin.com/in/seu-perfil"
          value={materials.linkedin}
          disabled={loading}
          onChange={(e) => onChange({ linkedin: e.target.value })}
          className={FIELD_CLASS}
        />
      </div>

      {showLinks ? (
        OPTIONAL_LINKS.map(({ name, label, placeholder }) => (
          <div key={name} className="flex flex-col gap-1.5">
            <Label htmlFor={`materials-${name}`}>
              {label} <span className="font-normal text-muted-foreground">(opcional)</span>
            </Label>
            <Input
              id={`materials-${name}`}
              type="text"
              inputMode="url"
              autoCapitalize="none"
              maxLength={500}
              placeholder={placeholder}
              value={materials[name]}
              disabled={loading}
              onChange={(e) => onChange({ [name]: e.target.value })}
              className={FIELD_CLASS}
            />
          </div>
        ))
      ) : (
        <button
          type="button"
          onClick={() => setShowLinks(true)}
          className="flex min-h-11 items-center gap-1.5 self-start font-bold text-primary underline decoration-2 underline-offset-4"
        >
          <ChevronDown className="h-4 w-4" aria-hidden="true" />
          Adicionar GitHub ou portfólio (opcional)
        </button>
      )}

      <StepNavigation
        onBack={onBack}
        onNext={onNext}
        canGoNext={hasResume && hasLinkedin}
        isFirst={false}
        isLast={false}
        loading={loading}
        loadingLabel="Salvando..."
      />

      <div className="flex flex-col items-center gap-1 border-t border-border pt-4 text-center">
        <button
          type="button"
          onClick={onSaveForLater}
          disabled={loading}
          className="min-h-11 px-3 font-bold text-primary underline decoration-2 underline-offset-4"
        >
          Salvar e terminar depois
        </button>
        {holdLabel && (
          <p className="text-xs text-muted-foreground">
            Seu horário fica reservado até {holdLabel}.
          </p>
        )}
      </div>
    </div>
  )
}
