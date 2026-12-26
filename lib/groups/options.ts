/** Opções dos grupos de conversação, iguais no site, na área do membro e no painel. */

export const GROUP_LANGUAGES = {
  en: { name: "Inglês", greeting: "Hello" },
  fr: { name: "Francês", greeting: "Bonjour" },
  es: { name: "Espanhol", greeting: "Hola" },
} as const

export type GroupLanguage = keyof typeof GROUP_LANGUAGES
export const GROUP_LANGUAGE_CODES = Object.keys(GROUP_LANGUAGES) as [GroupLanguage, ...GroupLanguage[]]

export const GROUP_LEVELS = [
  { value: "beginner", label: "Iniciante" },
  { value: "intermediate", label: "Intermediário" },
  { value: "advanced", label: "Avançado" },
  { value: "unknown", label: "Não sei" },
] as const

export const GROUP_FORMATS = [
  { value: "online", label: "Online" },
  { value: "in_person", label: "Presencial em Fortaleza" },
  { value: "both", label: "Os dois" },
] as const

export const GROUP_PERIODS = [
  { value: "weekday_morning", label: "Dia de semana, manhã" },
  { value: "weekday_afternoon", label: "Dia de semana, tarde" },
  { value: "weekday_evening", label: "Dia de semana, noite" },
  { value: "weekend", label: "Fim de semana" },
] as const

type Option = { readonly value: string; readonly label: string }

export function optionLabel(options: readonly Option[], value: string): string {
  return options.find((option) => option.value === value)?.label ?? value
}

export function optionValues<T extends string>(
  options: readonly { readonly value: T }[],
): [T, ...T[]] {
  return options.map((option) => option.value) as [T, ...T[]]
}
