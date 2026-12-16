"use client"

import { useRef, useState } from "react"
import { CheckCircle2, Loader2, Upload } from "lucide-react"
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
  /** Token recebido ao concluir a solicitação; identifica o perfil do e-mail. */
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
        className="flex w-full flex-col items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 p-4 text-center"
      >
        <CheckCircle2 className="h-6 w-6 text-primary" aria-hidden="true" />
        <p className="text-sm font-medium text-foreground">Materiais recebidos, obrigado!</p>
        {skippedLinks.length > 0 && (
          <p className="text-xs text-muted-foreground">
            Já havia outro link cadastrado para {skippedLinks.join(", ")}, e ele foi
            mantido. Para alterar, acesse Minhas Mentorias.
          </p>
        )}
        <button
          type="button"
          onClick={() => setStatus("idle")}
          className="text-sm font-medium text-primary hover:underline"
        >
          Enviar outro material
        </button>
      </div>
    )
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="flex w-full flex-col gap-4 rounded-lg border border-border bg-secondary/40 p-4 text-left"
    >
      <div className="flex flex-col gap-2 text-sm text-muted-foreground">
        <h4 className="text-base font-semibold text-foreground">
          Prepare-se para a nossa conversa
        </h4>
        <p>
          Para que nossa conversa seja leve, produtiva e realmente ajude no seu
          momento, seguem alguns combinados simples de preparação.
        </p>
        <p>
          <span className="font-medium text-foreground">
            Envio de materiais (até 24h antes):
          </span>{" "}
          me mande por aqui seu Currículo (PDF), link do LinkedIn, GitHub e
          Portfólio — apenas o que você já tiver pronto, sem pressão! Se ainda
          não tiver algum deles, não tem problema algum, a gente estrutura
          juntos.
        </p>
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
          className="h-11 cursor-pointer"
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
            className="h-11"
          />
        </div>
      ))}

      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}

      <Button type="submit" disabled={!hasMaterial || status === "loading"} className="min-h-11">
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
