"use client"

import { useEffect, useState } from "react"
import { KeyRound } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  AccessField,
  AccessShell,
  AccessSubmit,
  postAccess,
} from "@/components/minhas-mentorias/access/access-shell"
import { safeNextPath, withNext } from "@/lib/utils/safe-next"

export default function RedefinirSenhaPage() {
  const [token, setToken] = useState("")
  const [next, setNext] = useState<string | null>(null)
  const [password, setPassword] = useState("")
  const [confirmation, setConfirmation] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const router = useRouter()

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.slice(1))
    setToken(params.get("token") || "")
    setNext(safeNextPath(params.get("next")))
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!token) {
      setError("Link inválido. Abra o link completo do e-mail ou solicite um novo.")
      return
    }
    if (password !== confirmation) {
      setError("As senhas não são iguais.")
      return
    }
    setLoading(true)
    setError("")

    const failure = await postAccess("/api/minhas-mentorias/reset-password", {
      token,
      password,
    })
    if (failure) {
      setError(failure)
      setLoading(false)
      return
    }

    router.replace(next ?? "/minhas-mentorias/historico")
    router.refresh()
  }

  return (
    <AccessShell
      icon={KeyRound}
      title="Defina sua senha"
      description="Use pelo menos 8 caracteres. Depois de salvar, você já entra em Minhas Mentorias."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AccessField
          id="password"
          label="Nova senha"
          type="password"
          autoComplete="new-password"
          minLength={8}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          disabled={loading}
        />
        <AccessField
          id="confirmation"
          label="Confirme a senha"
          type="password"
          autoComplete="new-password"
          minLength={8}
          value={confirmation}
          onChange={(e) => setConfirmation(e.target.value)}
          disabled={loading}
        />

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        <AccessSubmit loading={loading} loadingLabel="Salvando...">
          Salvar e entrar
        </AccessSubmit>
      </form>

      <Link
        href={withNext("/minhas-mentorias/recuperar-senha", next)}
        className="text-center text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        Solicitar um novo link
      </Link>
    </AccessShell>
  )
}
