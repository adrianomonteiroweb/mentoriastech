"use client"

import { useRef, useState } from "react"
import { Camera, Loader2, Trash2 } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"

const ACCEPTED = "image/png,image/jpeg,image/webp"
const MAX_BYTES = 2 * 1024 * 1024

function initialsOf(name: string) {
  return (
    name
      .split(" ")
      .filter(Boolean)
      .map((part) => part[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "M"
  )
}

interface AvatarUploaderProps {
  name: string
  avatarUrl: string | null
  /** Quando o admin edita a foto de outro mentor. */
  profileId?: string
  onChange?: (avatarUrl: string | null) => void
}

export function AvatarUploader({ name, avatarUrl, profileId, onChange }: AvatarUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [url, setUrl] = useState(avatarUrl)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")

  const endpoint = profileId
    ? `/api/profile/avatar?profileId=${encodeURIComponent(profileId)}`
    : "/api/profile/avatar"

  function update(next: string | null) {
    setUrl(next)
    onChange?.(next)
  }

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return

    setError("")
    if (!ACCEPTED.split(",").includes(file.type)) {
      setError("Use uma imagem PNG, JPG ou WEBP.")
      return
    }
    if (file.size > MAX_BYTES) {
      setError("A imagem deve ter no máximo 2 MB.")
      return
    }

    setBusy(true)
    try {
      const body = new FormData()
      body.append("file", file)
      const res = await fetch(endpoint, { method: "POST", body })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Erro ao enviar a foto")
      update(json.data.avatar_url)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao enviar a foto")
    } finally {
      setBusy(false)
    }
  }

  async function handleRemove() {
    setError("")
    setBusy(true)
    try {
      const res = await fetch(endpoint, { method: "DELETE" })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Erro ao remover a foto")
      update(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao remover a foto")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:gap-5">
      <Avatar className="h-24 w-24 border border-border">
        {url ? <AvatarImage src={url} alt={name || "Foto de perfil"} className="object-cover" /> : null}
        <AvatarFallback className="text-xl">{initialsOf(name)}</AvatarFallback>
      </Avatar>
      <div className="flex flex-col items-center gap-2 sm:items-start">
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" onClick={() => inputRef.current?.click()} disabled={busy}>
            {busy ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Camera className="mr-1 h-4 w-4" />}
            {url ? "Trocar foto" : "Enviar foto"}
          </Button>
          {url && (
            <Button type="button" size="sm" variant="outline" onClick={handleRemove} disabled={busy}>
              <Trash2 className="mr-1 h-4 w-4" />
              Remover
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">PNG, JPG ou WEBP até 2 MB. Aparece na página inicial.</p>
        {error && <p className="text-xs text-destructive">{error}</p>}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED}
        className="hidden"
        onChange={handleFile}
        aria-label="Selecionar foto de perfil"
      />
    </div>
  )
}
