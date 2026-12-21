"use client"

import { useState } from "react"
import { ORIGIN_OPTIONS, type OriginCategoryValue } from "@/lib/types/booking"
import { Input } from "@/components/ui/input"
import { PhoneNumberInput } from "@/components/ui/phone-number-input"
import { Textarea } from "@/components/ui/textarea"
import { Choice, ChoiceGroup } from "../choice-group"
import { StepHeading } from "../step-heading"
import { StepNavigation } from "../step-navigation"

interface ContactStepProps {
  name: string
  email: string
  whatsapp: string
  notes: string
  document?: string
  mentoringType?: string
  isReturningMentee?: boolean
  originCategory?: OriginCategoryValue
  originDescription?: string
  isAuthenticated: boolean
  loading?: boolean
  onChangeName: (v: string) => void
  onChangeEmail: (v: string) => void
  onChangeWhatsapp: (v: string) => void
  onChangeNotes: (v: string) => void
  onChangeDocument?: (v: string) => void
  onChangeReturningMentee?: (v: boolean) => void
  onChangeOrigin?: (category: OriginCategoryValue, description: string) => void
  onNext: () => void
  onBack: () => void
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// 16 px evita o zoom automático do iOS ao focar o campo.
const FIELD_CLASS = "h-12 rounded-xl text-base"

const ORIGIN_DETAIL: Partial<
  Record<OriginCategoryValue, { label: string; placeholder: string }>
> = {
  indicacao: { label: "Quem indicou?", placeholder: "Nome de quem indicou" },
  ia: { label: "Qual IA?", placeholder: "Ex.: ChatGPT, Gemini, Copilot" },
  google: { label: "O que você pesquisou?", placeholder: "Ex.: mentoria de programação" },
  palestra: { label: "Qual palestra?", placeholder: "Nome da palestra" },
  evento: { label: "Qual evento?", placeholder: "Nome do evento" },
}

function Field({
  id,
  label,
  optional = false,
  hint,
  error,
  children,
}: {
  id: string
  label: string
  optional?: boolean
  hint?: string
  error?: string
  children: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium text-foreground">
        {label}
        {optional && <span className="font-normal text-muted-foreground"> (opcional)</span>}
      </label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}

export function ContactStep({
  name,
  email,
  whatsapp,
  notes,
  document = "",
  mentoringType,
  isReturningMentee = false,
  originCategory = "",
  originDescription = "",
  isAuthenticated,
  loading = false,
  onChangeName,
  onChangeEmail,
  onChangeWhatsapp,
  onChangeNotes,
  onChangeDocument = () => {},
  onChangeReturningMentee = () => {},
  onChangeOrigin = () => {},
  onNext,
  onBack,
}: ContactStepProps) {
  const [emailTouched, setEmailTouched] = useState(false)
  const isPaid = mentoringType === "paid"
  const isFree = !mentoringType || mentoringType === "free"
  const isEmailValid = EMAIL_PATTERN.test(email.trim())
  const emailError =
    emailTouched && email.trim() && !isEmailValid
      ? "Confira o e-mail. Exemplo: nome@email.com"
      : undefined
  const originDetail = ORIGIN_DETAIL[originCategory]
  const canProceed =
    isEmailValid &&
    (isReturningMentee ||
      (name.trim().length > 0 && whatsapp.trim().length > 0 && originCategory.length > 0))

  return (
    <div className="flex flex-col gap-5">
      <StepHeading
        title="Como falamos com você?"
        description={
          isAuthenticated
            ? "Seus dados foram preenchidos automaticamente. Edite se necessário."
            : "Usamos seus dados apenas para combinar a mentoria."
        }
      />

      <ChoiceGroup label="Você já fez mentoria antes?" className="grid grid-cols-2 gap-2">
        {[
          { value: false, label: "Primeira vez" },
          { value: true, label: "Já fui mentorado" },
        ].map((option) => (
          <Choice
            key={option.label}
            selected={isReturningMentee === option.value}
            tabbable={isReturningMentee === option.value}
            onSelect={() => onChangeReturningMentee(option.value)}
            className="min-h-12 p-2 text-center text-sm font-medium"
          >
            {option.label}
          </Choice>
        ))}
      </ChoiceGroup>

      {!isReturningMentee && (
        <Field id="booking-name" label="Nome e sobrenome">
          <Input
            id="booking-name"
            type="text"
            required
            autoComplete="name"
            placeholder="Seu nome e sobrenome"
            value={name}
            onChange={(e) => onChangeName(e.target.value)}
            className={FIELD_CLASS}
          />
        </Field>
      )}

      <Field
        id="booking-email"
        label={isReturningMentee ? "E-mail usado antes" : "E-mail"}
        error={emailError}
      >
        <Input
          id="booking-email"
          type="email"
          inputMode="email"
          required
          autoComplete="email"
          autoCapitalize="none"
          placeholder={isReturningMentee ? "E-mail do agendamento anterior" : "seu@email.com"}
          value={email}
          aria-invalid={Boolean(emailError)}
          aria-describedby={emailError ? "booking-email-error" : undefined}
          onChange={(e) => onChangeEmail(e.target.value)}
          onBlur={() => setEmailTouched(true)}
          className={FIELD_CLASS}
        />
      </Field>

      {!isReturningMentee && (
        <>
          <Field id="booking-whatsapp" label="WhatsApp">
            <PhoneNumberInput
              id="booking-whatsapp"
              required
              value={whatsapp}
              onChange={onChangeWhatsapp}
              className="min-h-12 rounded-xl px-4"
            />
          </Field>

          <Field id="booking-origin" label="Onde conheceu a mentoria?">
            <select
              id="booking-origin"
              required
              value={originCategory}
              onChange={(e) => onChangeOrigin(e.target.value as OriginCategoryValue, "")}
              className={`${FIELD_CLASS} w-full border border-input bg-background px-3 text-foreground`}
            >
              <option value="">Selecione uma opção</option>
              {ORIGIN_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>

          {originDetail && (
            <Field id="booking-origin-description" label={originDetail.label} optional>
              <Input
                id="booking-origin-description"
                type="text"
                maxLength={500}
                value={originDescription}
                onChange={(e) => onChangeOrigin(originCategory, e.target.value)}
                placeholder={originDetail.placeholder}
                className={FIELD_CLASS}
              />
            </Field>
          )}
        </>
      )}

      {isPaid && (
        <Field
          id="booking-document"
          label="CPF"
          optional
          hint="Pode ser exigido pelo banco para gerar o Pix."
        >
          <Input
            id="booking-document"
            type="text"
            inputMode="numeric"
            placeholder="Somente números"
            value={document}
            onChange={(e) => onChangeDocument(e.target.value.replace(/\D/g, "").slice(0, 14))}
            className={FIELD_CLASS}
          />
        </Field>
      )}

      {/* Na gratuita, o objetivo já é perguntado na etapa "Seu momento". */}
      {!isFree && (
        <Field id="booking-notes" label="Observações" optional>
          <Textarea
            id="booking-notes"
            value={notes}
            onChange={(e) => onChangeNotes(e.target.value)}
            placeholder="O que você quer abordar na mentoria?"
            className="min-h-24 rounded-xl text-base"
          />
        </Field>
      )}

      <StepNavigation
        onBack={onBack}
        onNext={onNext}
        canGoNext={canProceed}
        isFirst={false}
        isLast={false}
        loading={loading}
        loadingLabel="Salvando..."
      />
    </div>
  )
}
