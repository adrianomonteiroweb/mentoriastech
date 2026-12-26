"use client"

import { useEffect, useState } from "react"
import { Mail, MailCheck } from "lucide-react"
import Link from "next/link"
import {
  AccessField,
  AccessShell,
  AccessSubmit,
  postAccess,
} from "@/components/minhas-mentorias/access/access-shell"
import { safeNextPath, withNext } from "@/lib/utils/safe-next"

export default function RecuperarSenhaPage() {
  const [email, setEmail] = useState("")
  const [next, setNext] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)
  const [error, setError] = useState("")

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

    const failure = await postAccess("/api/minhas-mentorias/forgot-password", {
      email,
      ...(next && { next }),
    })
    if (failure) setError(failure)
    else setSent(true)
    setLoading(false)
  }

  const backLink = (
    <Link
      href={withNext("/minhas-mentorias", next)}
      className="text-center text-xs text-muted-foreground hover:text-foreground transition-colors"
    >
      Voltar para o login
    </Link>
  )

  if (sent) {
    return (
      <AccessShell
        icon={MailCheck}
        title="Verifique seu e-mail"
        description={
          <>
            Se houver um cadastro com{" "}
            <span className="font-medium text-foreground">{email}</span>, você receberá um
            link para definir sua senha. Ele vale por 1 hora. Confira também o spam.
          </>
        }
      >
        <button
          type="button"
          onClick={() => setSent(false)}
          className="font-bold text-primary underline decoration-2 underline-offset-4"
        >
          Não recebi — tentar novamente
        </button>
        {backLink}
      </AccessShell>
    )
  }

  return (
    <AccessShell
      icon={Mail}
      title="Criar ou recuperar senha"
      description="Informe o e-mail que você usou no agendamento ou no pedido para participar de um grupo. Enviaremos um link para você definir sua senha."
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

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        <AccessSubmit loading={loading} loadingLabel="Enviando...">
          Enviar link
        </AccessSubmit>
      </form>
      {backLink}
    </AccessShell>
  )
}
