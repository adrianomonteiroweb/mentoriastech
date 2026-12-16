import { z } from "zod"

/**
 * Retorna a URL normalizada quando o texto inteiro é um link http(s); senão null.
 * Outros protocolos (ex.: javascript:) são recusados, então é seguro usar em href.
 */
function asHttpUrl(text: string): string | null {
  if (/\s/.test(text)) return null
  try {
    const url = new URL(text)
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null
  } catch {
    return null
  }
}

/**
 * Link de perfil opcional: completa `https://` quando faltar, exige o domínio
 * informado (aceita subdomínios) e converte texto vazio em null.
 */
function profileLinkSchema(label: string, domain?: string) {
  return z
    .string()
    .trim()
    .max(500, `${label}: link muito longo`)
    .transform((value, ctx) => {
      if (!value) return null
      const url = asHttpUrl(/^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`)
      const host = url ? new URL(url).hostname : ""
      const isValid = domain
        ? host === domain || host.endsWith(`.${domain}`)
        : host.includes(".")
      if (!url || !isValid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: domain
            ? `${label}: informe um link de ${domain}`
            : `${label}: informe um link válido`,
        })
        return z.NEVER
      }
      return url
    })
}

export const linkedinLinkSchema = profileLinkSchema("LinkedIn", "linkedin.com")
export const githubLinkSchema = profileLinkSchema("GitHub", "github.com")
export const portfolioLinkSchema = profileLinkSchema("Portfólio")
