"use client"

import { useRef, useState } from "react"
import { CheckCircle2, Loader2, Upload } from "lucide-react"
import { EloMascot } from "@/components/elo-mascot"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { MAX_MATERIALS_RESUME_SIZE } from "@/lib/booking/materials-rules"

const LINK_FIELDS = [
  { name: "linkedin", label: "LinkedIn", placeholder: "linkedin.com/in/seu-perfil" },
  { name: "github", label: "GitHub", placeholder: "github.com/seu-usuario" },
  { name: "portfolio", label: "Portfólio", placeholder: "seusite.com" },
] as const

const EMPTY_LINKS = { linkedin: "", github: "", portfolio: "" }

interface MaterialsFormProps {
  /** Token recebido ao concluir a solicitação; identifica a mentoria e o perfil. */
  token: string
}

export function MaterialsForm({ token }: MaterialsFormProps) {
  const [links, setLinks] = useState(EMPTY_LINKS)
  const [resume, setResume] = useState<File | null>(null)
  const [status, setStatus] = useState<"idle" | "loading" | "success">("idle")
  const [error, setError] = useState("")
  const [skippedLinks, setSkippedLinks] = useState<string[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  const hasMaterial = Boolean(resume) || Object.values(links).some((v) => v.trim())

  function handleFile(file: File | null) {
    setError("")
    if (file && !file.name.toLowerCase().endsWith(".pdf")) {
      setError("Envie o currículo em PDF.")
    } else if (file && file.size > MAX_MATERIALS_RESUME_SIZE) {
      setError("Currículo muito grande. Tamanho máximo: 4 MB.")
    } else {
      setResume(file)
      return
    }
    setResume(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!hasMaterial) return

    setStatus("loading")
    setError("")

    const body = new FormData()
    for (const { name } of LINK_FIELDS) body.set(name, links[name])
    if (resume) body.set("resume", resume)

    try {
      const res = await fetch("/api/booking/materials", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body,
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) {
        throw new Error(data?.error || "Erro ao enviar materiais")
      }
      setLinks(EMPTY_LINKS)
      setResume(null)
      setSkippedLinks(data?.skippedLinks || [])
      setStatus("success")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao enviar materiais")
      setStatus("idle")
    }
  }

  if (status === "success") {
    return (
      <div
        role="status"
        className="flex w-full flex-col items-center gap-2 rounded-2xl bg-primary/5 p-5 text-center"
      >
        <CheckCircle2 className="h-6 w-6 text-primary" aria-hidden="true" />
        <p className="text-sm font-medium text-foreground">Materiais recebidos, obrigado!</p>
        <p className="text-sm text-muted-foreground">
          Seu mentor já pode vê-los. Eles também ficam em Minhas Mentorias.
        </p>
        {skippedLinks.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Seu perfil já tinha outro link de {skippedLinks.join(", ")}, que foi mantido. O
            mentor recebeu o novo. Para trocar no perfil, acesse Minhas Mentorias.
          </p>
        )}
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="min-h-11 px-3 text-sm font-medium text-primary hover:underline"
        >
          Enviar outro material
        </button>
      </div>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-labelledby="materials-title"
      className="flex w-full flex-col gap-4 rounded-2xl bg-secondary/50 p-4 text-left sm:p-5"
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <h4 id="materials-title" className="font-semibold text-foreground">
            Ajude o mentor a se preparar
          </h4>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            Envie o que já tiver, até 24h antes. Tudo é opcional: o que faltar, vocês
            constroem juntos.
          </p>
        </div>
        <EloMascot pose="prancheta" height={88} />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="materials-resume">Currículo (PDF, até 4 MB)</Label>
        <Input
          ref={fileInputRef}
          id="materials-resume"
          type="file"
          accept="application/pdf,.pdf"
          disabled={status === "loading"}
          onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
          className="h-12 cursor-pointer rounded-xl bg-background pt-2.5"
        />
      </div>

      {LINK_FIELDS.map(({ name, label, placeholder }) => (
        <div key={name} className="flex flex-col gap-1.5">
          <Label htmlFor={`materials-${name}`}>{label}</Label>
          <Input
            id={`materials-${name}`}
            type="text"
            inputMode="url"
            autoCapitalize="none"
            maxLength={500}
            placeholder={placeholder}
            value={links[name]}
            disabled={status === "loading"}
            onChange={(e) => setLinks((prev) => ({ ...prev, [name]: e.target.value }))}
            className="h-12 rounded-xl bg-background text-base"
          />
        </div>
      ))}

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <Button type="submit" disabled={!hasMaterial || status === "loading"} className="min-h-12 rounded-xl text-base font-semibold">
        {status === "loading" ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Upload className="h-4 w-4" aria-hidden="true" />
        )}
        {status === "loading" ? "Enviando..." : "Enviar materiais"}
      </Button>
    </form>
  )
}
