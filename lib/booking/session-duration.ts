/** Duração da mentoria gratuita, usada nos textos e no evento do Google Calendar. */
export const FREE_SESSION_MINUTES = 30

const DEFAULT_SESSION_MINUTES = 60

export function getSessionMinutes(bookingType: string | null | undefined): number {
  return bookingType === "free" ? FREE_SESSION_MINUTES : DEFAULT_SESSION_MINUTES
}
