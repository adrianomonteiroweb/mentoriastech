"use client"

import { useEffect, useState } from "react"
import { Loader2, Save } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { PhoneNumberInput } from "@/components/ui/phone-number-input"
import { AvatarUploader } from "@/components/dashboard/mentor/avatar-uploader"
import type { Profile } from "@/lib/types/database"

const BIO_MAX = 500

export function MentorProfileForm() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  const [fullName, setFullName] = useState("")
  const [whatsapp, setWhatsapp] = useState("")
  const [linkedinUrl, setLinkedinUrl] = useState("")
  const [instagramUrl, setInstagramUrl] = useState("")
  const [bio, setBio] = useState("")

  useEffect(() => {
    fetch("/api/profile")
      .then((r) => r.json())
      .then((json) => {
        if (!json.data) return
        setProfile(json.data)
        setFullName(json.data.full_name || "")
        setWhatsapp(json.data.whatsapp || "")
        setLinkedinUrl(json.data.linkedin_url || "")
        setInstagramUrl(json.data.instagram_url || "")
        setBio(json.data.bio || "")
      })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError("")
    setMessage("")

    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: fullName,
          whatsapp,
          linkedin_url: linkedinUrl || "",
          instagram_url: instagramUrl || "",
          bio,
        }),
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || "Erro ao salvar")
      setMessage("Perfil atualizado com sucesso!")
      setTimeout(() => setMessage(""), 3000)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erro ao salvar")
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (!profile) {
    return <p className="text-sm text-destructive">Não foi possível carregar seu perfil.</p>
  }

  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Foto de perfil</CardTitle>
          <CardDescription>Mentorados veem sua foto ao escolher com quem agendar.</CardDescription>
        </CardHeader>
        <CardContent>
          <AvatarUploader name={fullName || profile.email} avatarUrl={profile.avatar_url} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Dados públicos</CardTitle>
          <CardDescription>Nome e bio aparecem no seu card na página inicial.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="fullName">Nome</Label>
              <Input id="fullName" value={fullName} onChange={(e) => setFullName(e.target.value)} required minLength={2} />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="bio">Bio</Label>
              <Textarea
                id="bio"
                value={bio}
                maxLength={BIO_MAX}
                rows={4}
                placeholder="Ex.: Dev sênior, ajudo pessoas em transição de carreira a conseguir a primeira vaga."
                onChange={(e) => setBio(e.target.value)}
              />
              <span className="self-end text-xs text-muted-foreground">
                {bio.length}/{BIO_MAX}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="linkedin">LinkedIn</Label>
              <Input
                id="linkedin"
                type="url"
                value={linkedinUrl}
                placeholder="https://www.linkedin.com/in/..."
                onChange={(e) => setLinkedinUrl(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="instagram">Instagram</Label>
              <Input
                id="instagram"
                type="url"
                value={instagramUrl}
                placeholder="https://www.instagram.com/..."
                onChange={(e) => setInstagramUrl(e.target.value)}
              />
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="whatsapp">WhatsApp (não é exibido publicamente)</Label>
              <PhoneNumberInput id="whatsapp" value={whatsapp} onChange={setWhatsapp} />
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}
            {message && <p className="text-sm text-green-500">{message}</p>}

            <Button type="submit" disabled={saving} className="self-start">
              {saving ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Save className="mr-1 h-4 w-4" />}
              Salvar perfil
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  )
}
