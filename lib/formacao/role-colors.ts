/**
 * Cor constante por papel (viés de reconhecimento: o mesmo papel tem sempre a
 * mesma cor em todos os componentes). O token vem de formacao_papeis.cor.
 */
export interface RoleColorClasses {
  bg: string
  text: string
  border: string
  dot: string
}

const MAP: Record<string, RoleColorClasses> = {
  amber: {
    bg: "bg-warning-soft",
    text: "text-warning",
    border: "border-warning/60",
    dot: "bg-warning",
  },
  blue: {
    bg: "bg-primary/15",
    text: "text-primary",
    border: "border-primary/60",
    dot: "bg-primary",
  },
  green: {
    bg: "bg-success-soft",
    text: "text-success",
    border: "border-success/60",
    dot: "bg-success",
  },
  purple: {
    bg: "bg-chart-4/15",
    text: "text-chart-4",
    border: "border-chart-4/60",
    dot: "bg-chart-4",
  },
  cyan: {
    bg: "bg-chart-3/15",
    text: "text-chart-3",
    border: "border-chart-3/60",
    dot: "bg-chart-3",
  },
}

const FALLBACK: RoleColorClasses = {
  bg: "bg-primary/15",
  text: "text-primary",
  border: "border-primary/30",
  dot: "bg-primary",
}

export function roleColor(cor: string | null | undefined): RoleColorClasses {
  return (cor && MAP[cor]) || FALLBACK
}
