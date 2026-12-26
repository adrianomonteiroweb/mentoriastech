const ALLOWED = /^\/(grupos|minhas-mentorias)\/[a-z0-9/-]+$/i

/** Destino depois do login: só caminhos de grupos ou de Minhas Mentorias. */
export function safeNextPath(value: string | null | undefined): string | null {
  return value && ALLOWED.test(value) ? value : null
}

/** Acrescenta `next` a um endereço interno, preservando os parâmetros que ele já tem. */
export function withNext(path: string, next: string | null): string {
  if (!next) return path
  return `${path}${path.includes("?") ? "&" : "?"}next=${encodeURIComponent(next)}`
}
