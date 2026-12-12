/**
 * Mensagens (pt-BR) para falhas ao criar eventos no Google Calendar.
 * Módulo separado de `google-calendar.ts` para não carregar `googleapis`
 * apenas para montar a mensagem de aviso.
 */

export const CALENDAR_NOT_CONNECTED_MESSAGE =
  "Agendamento salvo, mas o Google Calendar não está conectado. Conecte sua conta em Configurações."

export const CALENDAR_NO_MENTOR_MESSAGE =
  "Agendamento salvo, mas sem mentor definido o evento não foi criado no Google Calendar."

function getErrorCode(error: unknown): string {
  if (!error || typeof error !== "object") return ""
  const err = error as {
    message?: unknown
    response?: { data?: { error?: unknown } }
  }
  const responseCode = err.response?.data?.error
  if (typeof responseCode === "string") return responseCode
  return typeof err.message === "string" ? err.message : ""
}

/**
 * Traduz o erro do Google em uma mensagem acionável para o mentor.
 */
export function describeCalendarError(error: unknown): string {
  const code = getErrorCode(error)

  if (code.includes("invalid_client")) {
    return "Agendamento salvo, mas o evento não foi criado: as credenciais do app Google (GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET) são inválidas no servidor ou diferentes das usadas ao conectar a conta."
  }

  if (code.includes("unauthorized_client")) {
    return "Agendamento salvo, mas a conta Google foi conectada por outro app Google (client OAuth diferente). Reconecte sua conta em Configurações."
  }

  if (code.includes("invalid_grant")) {
    return "Agendamento salvo, mas a conexão com o Google expirou ou foi revogada. Reconecte sua conta em Configurações."
  }

  return "Agendamento salvo, mas não foi possível criar o evento no Google Calendar."
}

/**
 * Versão curta (sem o prefixo "Agendamento salvo, mas") para a tela de
 * Configurações.
 */
export function describeCalendarConnectionError(error: unknown): string {
  const code = getErrorCode(error)
  if (code.includes("invalid_client")) {
    return "As credenciais do app Google (GOOGLE_CLIENT_ID/GOOGLE_CLIENT_SECRET) foram recusadas pelo Google. Confira os valores no servidor (sem espaços ou aspas) e se o secret não foi rotacionado."
  }
  if (code.includes("unauthorized_client")) {
    return "Esta conexão foi feita com outro app Google (client OAuth diferente). Reconecte sua conta."
  }
  if (code.includes("invalid_grant")) {
    return "A conexão expirou ou foi revogada. Reconecte sua conta."
  }
  return "Não foi possível validar a conexão com o Google Calendar."
}
