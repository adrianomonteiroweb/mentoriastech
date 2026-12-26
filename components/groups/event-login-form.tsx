"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { AccessField, AccessSubmit, postAccess } from "@/components/minhas-mentorias/access/access-shell"
import { withNext } from "@/lib/utils/safe-next"

/** Login na própria página do evento. Entrar não faz check-in: a pessoa ainda confirma. */
export function EventLoginForm({ eventId }: { eventId: string }) {
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError("")
    const failure = await postAccess("/api/minhas-mentorias/login", { email, password })
    if (failure) setError(failure)
    else router.refresh()
    setLoading(false)
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 flex max-w-sm flex-col gap-4">
      <AccessField
        id="event-email"
        label="E-mail"
        type="email"
        autoComplete="username"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        disabled={loading}
      />
      <AccessField
        id="event-password"
        label="Senha"
        type="password"
        autoComplete="current-password"
        value={password}
        onChange={(event) => setPassword(event.target.value)}
        disabled={loading}
      />
      {error && <p role="alert" className="font-semibold text-destructive">{error}</p>}
      <AccessSubmit loading={loading} loadingLabel="Entrando...">Entrar</AccessSubmit>
      <Link
        href={withNext("/minhas-mentorias/recuperar-senha", `/grupos/eventos/${eventId}`)}
        className="inline-flex min-h-11 items-center self-start font-bold text-primary underline decoration-2 underline-offset-4"
      >
        Esqueci minha senha
      </Link>
    </form>
  )
}
