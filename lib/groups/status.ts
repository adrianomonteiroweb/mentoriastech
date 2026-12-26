export type GroupStatus = "draft" | "open" | "closed" | "archived"
export type MembershipStatus = "pending" | "approved" | "rejected" | "left" | "removed"

export interface GroupAvailability {
  isOpen: boolean
  label: "Aberto" | "Fechado"
  detail: string
}

/** Situação do grupo para quem quer entrar. Sem vaga, ele aparece como fechado. */
export function getGroupAvailability(group: {
  status: GroupStatus
  maxMembers: number
  memberCount: number
}): GroupAvailability {
  const free = Math.max(0, group.maxMembers - group.memberCount)
  if (group.status !== "open") {
    return { isOpen: false, label: "Fechado", detail: "novos pedidos pausados" }
  }
  if (free === 0) return { isOpen: false, label: "Fechado", detail: "vagas preenchidas" }
  return {
    isOpen: true,
    label: "Aberto",
    detail: `${free} ${free === 1 ? "vaga livre" : "vagas livres"} de ${group.maxMembers}`,
  }
}
