"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Loader2 } from "lucide-react"
import { Choice, ChoiceGroup } from "@/components/booking/choice-group"
import { EloMascot } from "@/components/elo-mascot"
import { PillMultiSelect } from "@/components/minhas-mentorias/shared/pill-multi-select"
import { Input } from "@/components/ui/input"
import { PhoneNumberInput } from "@/components/ui/phone-number-input"
import { Textarea } from "@/components/ui/textarea"
import { GROUP_FORMATS, GROUP_LEVELS, GROUP_PERIODS } from "@/lib/groups/options"
import { trackPageEvent } from "@/lib/track-page"

interface GroupRequestFormProps {
  groupId: string
  /** Com sessão, o e-mail é o da conta e não pode ser trocado. */
  isLoggedIn: boolean
  initial: { name: string; email: string; whatsapp: string }
}

function SingleChoice({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-2">
      <p className="font-bold">{label}</p>
      <ChoiceGroup label={label} className="flex flex-wrap gap-2">
        {options.map((option, index) => (
          <Choice
            key={option.value}
            selected={value === option.value}
            tabbable={value ? value === option.value : index === 0}
            onSelect={() => onChange(option.value)}
            className="min-h-12 px-4 py-2 text-base"
          >
            {option.label}
          </Choice>
        ))}
      </ChoiceGroup>
    </div>
  )
}

export function GroupRequestForm({ groupId, isLoggedIn, initial }: GroupRequestFormProps) {
  const [name, setName] = useState(initial.name)
  const [email, setEmail] = useState(initial.email)
  const [whatsapp, setWhatsapp] = useState(initial.whatsapp)
  const [level, setLevel] = useState("")
  const [format, setFormat] = useState("")
  const [periods, setPeriods] = useState<string[]>([])
  const [message, setMessage] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [sent, setSent] = useState(false)
  const successRef = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (sent) successRef.current?.focus()
  }, [sent])

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    if (!level || !format || periods.length === 0) {
      setError("Escolha seu nível, como quer participar e pelo menos um período.")
      return
    }
    setLoading(true)
    setError("")
    try {
      const res = await fetch(`/api/groups/${groupId}/requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, whatsapp, level, format, periods, message }),
      })
      if (res.ok) {
        void trackPageEvent("click", "group_request")
        setSent(true)
      } else {
        const data = await res.json().catch(() => null)
        setError(data?.error || "Não foi possível enviar. Tente novamente.")
      }
    } catch {
      setError("Falha de conexão. Tente novamente.")
    }
    setLoading(false)
  }

  if (sent) {
    return (
      <div className="mt-4 flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <h3 ref={successRef} tabIndex={-1} className="text-xl font-bold outline-none">
            Pedido enviado
          </h3>
          <p className="mt-2 text-lg leading-relaxed text-muted-foreground">
            Seu pedido será analisado e ainda não garante a vaga. A resposta chega em{" "}
            <strong className="break-all text-foreground">{email}</strong>. Se for aprovado, você
            recebe o acesso ao grupo.
          </p>
        </div>
        <EloMascot pose="comemorando" height={110} />
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-6">
      <div className="flex flex-col gap-1.5">
        <label htmlFor="group-name" className="font-bold">Nome</label>
        <Input
          id="group-name"
          required
          minLength={2}
          maxLength={120}
          autoComplete="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="min-h-12"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="group-email" className="font-bold">E-mail</label>
        <Input
          id="group-email"
          type="email"
          required
          readOnly={isLoggedIn}
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-describedby="group-email-hint"
          className="min-h-12 read-only:bg-muted"
        />
        <p id="group-email-hint" className="text-sm text-muted-foreground">
          {isLoggedIn ? "É o e-mail da sua conta." : "Será usado para a resposta e para entrar no site."}
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="group-whatsapp" className="font-bold">WhatsApp</label>
        <PhoneNumberInput
          id="group-whatsapp"
          required
          value={whatsapp}
          onChange={setWhatsapp}
          className="min-h-12 rounded-xl border-2 border-input bg-card text-base"
        />
      </div>

      <SingleChoice label="Qual é o seu nível?" options={GROUP_LEVELS} value={level} onChange={setLevel} />
      <SingleChoice label="Como quer participar?" options={GROUP_FORMATS} value={format} onChange={setFormat} />
      <PillMultiSelect
        legend="Quando você costuma estar livre?"
        options={[...GROUP_PERIODS]}
        values={periods}
        onChange={setPeriods}
      />

      <div className="flex flex-col gap-1.5">
        <label htmlFor="group-message" className="font-bold">
          Quer contar algo mais? <span className="font-normal text-muted-foreground">(opcional)</span>
        </label>
        <Textarea
          id="group-message"
          maxLength={500}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder="Ex.: quero ganhar confiança para entrevistas"
        />
      </div>

      <p className="text-sm text-muted-foreground">
        Ao enviar, criamos seu cadastro e você concorda com os{" "}
        <Link href="/termos-de-uso" className="font-bold text-primary underline">termos de uso</Link> e a{" "}
        <Link href="/politica-de-privacidade" className="font-bold text-primary underline">
          política de privacidade
        </Link>
        .
      </p>

      {error && <p role="alert" className="font-semibold text-destructive">{error}</p>}

      <button type="submit" disabled={loading} className="btn btn-primary self-start text-lg max-sm:w-full">
        {loading && <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />}
        {loading ? "Enviando..." : "Enviar pedido"}
      </button>
    </form>
  )
}
