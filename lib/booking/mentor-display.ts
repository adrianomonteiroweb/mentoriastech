/** Iniciais (até 2 letras) para o fallback do avatar do mentor. */
export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "M"
  const first = parts[0][0] ?? ""
  const last = parts.length > 1 ? parts[parts.length - 1][0] ?? "" : ""
  return (first + last).toUpperCase()
}

export function getFirstName(name: string): string {
  return name.trim().split(/\s+/)[0] || "Mentor"
}
