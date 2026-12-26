"use client"

import { useEffect, useState } from "react"
import { LogIn } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { DonateWidget } from "@/components/donate-widget"
import {
  AccessField,
  AccessShell,
  AccessSubmit,
  postAccess,
} from "@/components/minhas-mentorias/access/access-shell"
import { safeNextPath, withNext } from "@/lib/utils/safe-next"

export default function MinhasMentoriasPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [next, setNext] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const router = useRouter()

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setNext(safeNextPath(params.get("next")))
    const emailParam = params.get("email")
    if (emailParam) setEmail(emailParam)
  }, [])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError("")

    const failure = await postAccess("/api/minhas-mentorias/login", { email, password })
    if (failure) {
      setError(failure)
      setLoading(false)
      return
    }

    router.push(next ?? "/minhas-mentorias/historico")
    router.refresh()
  }

  const passwordHref = withNext(
    email
      ? `/minhas-mentorias/recuperar-senha?email=${encodeURIComponent(email)}`
      : "/minhas-mentorias/recuperar-senha",
    next,
  )

  return (
    <AccessShell
      icon={LogIn}
      title="Minhas Mentorias"
      description="Acesse suas mentorias e seus grupos com o e-mail que você usou no agendamento ou no pedido para participar."
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AccessField
          id="email"
          label="E-mail"
          type="email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="seu@email.com"
          disabled={loading}
        />
        <AccessField
          id="password"
          label="Senha"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Sua senha"
          disabled={loading}
        />

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        <AccessSubmit loading={loading} loadingLabel="Entrando...">
          Entrar
        </AccessSubmit>
      </form>

      <div className="flex flex-col gap-3 text-center text-sm">
        <Link href={passwordHref} className="font-bold text-primary underline decoration-2 underline-offset-4">
          Esqueci minha senha
        </Link>
        <p className="text-muted-foreground">
          Primeiro acesso?{" "}
          <Link href={passwordHref} className="font-bold text-primary underline decoration-2 underline-offset-4">
            Crie sua senha
          </Link>
        </p>
      </div>

      <Link
        href="/"
        className="text-center text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        Voltar para o início
      </Link>

      <DonateWidget />
    </AccessShell>
  )
}
