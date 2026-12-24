import type { LucideIcon } from "lucide-react"
import { Loader2 } from "lucide-react"
import { SiteFooter } from "@/components/site-footer"
import { SiteHeader } from "@/components/site-header"

/** Estrutura comum das telas de entrada, recuperação e criação de senha. */
export function AccessShell({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon
  title: string
  description: React.ReactNode
  children: React.ReactNode
}) {
  return (
    <>
    <SiteHeader />
    <main id="conteudo" tabIndex={-1} className="flex min-h-[80vh] flex-col items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-sm flex-col gap-6">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
            <Icon className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="title-display text-3xl sm:text-4xl">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{description}</p>
        </div>
        {children}
      </div>
    </main>
    <SiteFooter />
    </>
  )
}

export function AccessField({
  id,
  label,
  ...props
}: { id: string; label: string } & React.ComponentProps<"input">) {
  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={id}
        className="font-bold text-foreground"
      >
        {label}
      </label>
      <input
        id={id}
        required
        className="rounded-xl border-2 border-input bg-card px-4 py-3 text-base text-foreground placeholder:text-muted-foreground transition-colors"
        {...props}
      />
    </div>
  )
}

export function AccessSubmit({
  loading,
  loadingLabel,
  children,
}: {
  loading: boolean
  loadingLabel: string
  children: React.ReactNode
}) {
  return (
    <button
      type="submit"
      disabled={loading}
      className="flex items-center justify-center gap-2 min-h-12 rounded-xl bg-primary px-6 py-3 text-lg font-bold text-primary-foreground hover:underline hover:decoration-2 hover:underline-offset-4 disabled:cursor-not-allowed disabled:opacity-50"
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {loading ? loadingLabel : children}
    </button>
  )
}

/** POST em JSON que retorna a mensagem de erro, ou null em caso de sucesso. */
export async function postAccess(
  url: string,
  body: Record<string, string>,
): Promise<string | null> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
    if (res.ok) return null
    const data = await res.json().catch(() => null)
    return data?.error || "Não foi possível concluir. Tente novamente."
  } catch {
    return "Falha de conexão. Tente novamente."
  }
}
