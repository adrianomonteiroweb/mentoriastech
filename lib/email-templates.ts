import { escapeHtml } from "@/lib/escape-html"
import { formatWhatsAppNumber } from "@/lib/whatsapp"
import { getTimezoneDisplay } from "@/lib/timezone"

const BRAND_BG = "#07172e"
const BRAND_PRIMARY = "#00489f"
/** Azul claro, para texto sobre BRAND_BG. */
const BRAND_ON_DARK = "#72bdff"
const BRAND_GREEN = "#eff6ff"
const BRAND_GREEN_TEXT = "#00489f"

function baseLayout(title: string, subtitle: string, content: string) {
  return `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; background: #f8fafb; border-radius: 12px;">
      <div style="background: ${BRAND_BG}; border-radius: 10px; padding: 24px; margin-bottom: 24px;">
        <h2 style="color: ${BRAND_ON_DARK}; margin: 0 0 4px 0; font-size: 20px;">${title}</h2>
        <p style="color: #c9d8ee; margin: 0; font-size: 13px;">${subtitle}</p>
      </div>
      ${content}
    </div>
  `
}

function infoTable(rows: { label: string; value: string }[]) {
  const rowsHtml = rows
    .map(
      (row, i) => `
      <tr>
        <td style="padding: 16px 20px; ${i < rows.length - 1 ? "border-bottom: 1px solid #f0f0f0;" : ""} font-weight: 600; color: #374151; width: 140px; font-size: 14px;">${row.label}</td>
        <td style="padding: 16px 20px; ${i < rows.length - 1 ? "border-bottom: 1px solid #f0f0f0;" : ""} color: #1f2937; font-size: 14px;">${row.value}</td>
      </tr>
    `,
    )
    .join("")

  return `
    <table style="width: 100%; border-collapse: collapse; background: #ffffff; border-radius: 10px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,0.08);">
      ${rowsHtml}
    </table>
  `
}

function actionBox(text: string) {
  return `
    <div style="margin-top: 20px; padding: 16px 20px; background: ${BRAND_GREEN}; border-radius: 10px; border-left: 4px solid ${BRAND_PRIMARY};">
      <p style="margin: 0; color: ${BRAND_GREEN_TEXT}; font-size: 13px; line-height: 1.5;">${text}</p>
    </div>
  `
}

function typeBadge(type: string) {
  const labels: Record<string, string> = {
    free: "Gratuita",
    paid: "Paga",
    private: "Particular",
  }
  const colors: Record<string, { bg: string; text: string }> = {
    free: { bg: "#ecfdf5", text: "#065f46" },
    paid: { bg: "#eff6ff", text: "#00489f" },
    private: { bg: "#fef3c7", text: "#92400e" },
  }
  const color = colors[type] || colors.free
  return `<span style="display: inline-block; background: ${color.bg}; color: ${color.text}; padding: 4px 12px; border-radius: 20px; font-size: 13px;">${labels[type] || type}</span>`
}

// ---------------------------------------------------------------------------
// Email para o MENTOR quando recebe nova solicitação
// ---------------------------------------------------------------------------

interface NewBookingToMentorParams {
  name: string
  email: string
  whatsapp?: string
  topic: string
  day: string
  time: string
  bookingType: string
  notes?: string
  sessionDate?: string
  /** Respostas da triagem */
  stage?: string
  goal?: string
}

export function newBookingToMentorEmail(params: NewBookingToMentorParams) {
  const now = new Date()
  const dateStr = now.toLocaleDateString("pt-BR")
  const timeStr = now.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })

  const typeLabel = params.bookingType === "free" ? "Gratuita" : params.bookingType === "paid" ? "Paga" : "Particular"

  const safeName = escapeHtml(params.name)
  const safeEmail = escapeHtml(params.email)
  const safeWhatsapp = escapeHtml(params.whatsapp || "Nao informado")
  const safeTopic = escapeHtml(params.topic)
  const safeDay = escapeHtml(params.day)
  const safeTime = escapeHtml(params.time)

  const rows = [
    { label: "Nome", value: safeName },
    { label: "E-mail", value: `<a href="mailto:${safeEmail}" style="color: #0d9488; text-decoration: none;">${safeEmail}</a>` },
    {
      label: "WhatsApp",
      value: params.whatsapp
        ? `<a href="https://wa.me/${formatWhatsAppNumber(params.whatsapp)}" style="color: #0d9488; text-decoration: none;">${safeWhatsapp}</a>`
        : safeWhatsapp,
    },
    { label: "Tipo", value: typeBadge(params.bookingType) },
    { label: "Tema", value: `<span style="display: inline-block; background: ${BRAND_GREEN}; color: ${BRAND_GREEN_TEXT}; padding: 4px 12px; border-radius: 20px; font-size: 13px;">${safeTopic}</span>` },
    { label: "Dia", value: safeDay },
    { label: "Horário", value: escapeHtml(formatTimeWithTimezone(params.sessionDate, params.time, params.whatsapp)) },
  ]

  if (params.stage) {
    rows.push({ label: "Momento atual", value: escapeHtml(params.stage) })
  }
  if (params.goal) {
    rows.push({ label: "Objetivo", value: escapeHtml(params.goal) })
  }

  if (params.notes) {
    rows.push({ label: "Observações", value: escapeHtml(params.notes) })
  }

  const tzInfo = params.whatsapp ? getTimezoneDisplay(params.whatsapp, params.sessionDate, params.time) : null
  if (tzInfo) {
    rows.push({ label: "Fuso do mentorado", value: escapeHtml(tzInfo.countryName) })
  }

  const subject = `Nova solicitação de mentoria ${typeLabel} - ${safeName} - ${safeTopic}`

  const html = baseLayout(
    `Nova Solicitação de Mentoria ${typeLabel}`,
    `Recebida em ${dateStr} às ${timeStr}`,
    infoTable(rows) +
      actionBox(
        `<strong>Ação recomendada:</strong> Responda este email ou entre em contato pelo WhatsApp para confirmar o agendamento.`,
      ),
  )

  return { subject, html }
}

interface PaidMentorshipToMentorParams {
  name: string
  email: string
  whatsapp?: string
  mentorshipTitle: string
  sessionDate: string
  startTime: string
  amountFormatted: string
  notes?: string
}

export function paidMentorshipRequestToMentorEmail(params: PaidMentorshipToMentorParams) {
  const safeName = escapeHtml(params.name)
  const safeEmail = escapeHtml(params.email)
  const safeWhatsapp = escapeHtml(params.whatsapp || "Nao informado")
  const safeTitle = escapeHtml(params.mentorshipTitle)

  const rows = [
    { label: "Nome", value: safeName },
    { label: "E-mail", value: `<a href="mailto:${safeEmail}" style="color: #0d9488; text-decoration: none;">${safeEmail}</a>` },
    {
      label: "WhatsApp",
      value: params.whatsapp
        ? `<a href="https://wa.me/${formatWhatsAppNumber(params.whatsapp)}" style="color: #0d9488; text-decoration: none;">${safeWhatsapp}</a>`
        : safeWhatsapp,
    },
    { label: "Mentoria", value: safeTitle },
    { label: "Valor", value: escapeHtml(params.amountFormatted) },
    { label: "Data", value: formatDateBR(params.sessionDate) },
    { label: "Horario", value: formatTimeBR(params.startTime) },
  ]

  if (params.notes) {
    rows.push({ label: "Observacoes", value: escapeHtml(params.notes) })
  }

  return {
    subject: `Solicitacao de mentoria paga - ${safeTitle} - ${safeName}`,
    html: baseLayout(
      "Nova solicitacao de mentoria paga",
      "Aguardando confirmacao do Pix pela Stripe",
      infoTable(rows) +
        actionBox(
          "<strong>Status:</strong> o horario foi reservado como pagamento pendente. A mentoria so deve ser considerada confirmada quando a Stripe confirmar o Pix.",
        ),
    ),
  }
}

export function paidMentorshipPaidToMentorEmail(params: PaidMentorshipToMentorParams) {
  const safeName = escapeHtml(params.name)
  const safeTitle = escapeHtml(params.mentorshipTitle)

  const rows = [
    { label: "Mentorado", value: safeName },
    { label: "Mentoria", value: safeTitle },
    { label: "Valor", value: escapeHtml(params.amountFormatted) },
    { label: "Data", value: formatDateBR(params.sessionDate) },
    { label: "Horario", value: formatTimeBR(params.startTime) },
  ]

  return {
    subject: `Pix confirmado - ${safeTitle} - ${safeName}`,
    html: baseLayout(
      "Pagamento Pix confirmado",
      "A mentoria paga agora pode ser agendada",
      infoTable(rows) +
        actionBox(
          "<strong>Proximo passo:</strong> acesse o admin para agendar a mentoria e criar o evento na agenda.",
        ),
    ),
  }
}

// ---------------------------------------------------------------------------
// Emails para o MENTORADO quando status do booking muda
// ---------------------------------------------------------------------------

interface StatusChangeParams {
  menteeName: string
  topicName: string
  sessionDate?: string
  startTime?: string
  bookingType: string
  googleEventId?: string | null
  googleMeetUrl?: string | null
  mentorEmail?: string
  mentorName?: string
  guestWhatsapp?: string | null
}

function meetRow(url?: string | null) {
  if (!url) return null
  const safeUrl = escapeHtml(url)
  return {
    label: "Google Meet",
    value: `<a href="${safeUrl}" style="color: #0d9488; text-decoration: none;">Entrar na reuniao</a>`,
  }
}

function formatDateBR(dateStr?: string) {
  if (!dateStr) return "A definir"
  const [y, m, d] = dateStr.split("-")
  return `${d}/${m}/${y}`
}

function formatTimeBR(timeStr?: string) {
  if (!timeStr) return "A definir"
  return timeStr.substring(0, 5)
}

function formatTimeWithTimezone(
  sessionDate?: string,
  startTime?: string,
  guestWhatsapp?: string | null,
): string {
  if (!startTime) return "A definir"
  const brTime = startTime.substring(0, 5)
  if (!guestWhatsapp) return brTime

  const tz = getTimezoneDisplay(guestWhatsapp, sessionDate, startTime)
  if (!tz) return brTime
  return tz.label
}

function timezoneNote(guestWhatsapp?: string | null, sessionDate?: string, startTime?: string): string {
  if (!guestWhatsapp) return ""
  const tz = getTimezoneDisplay(guestWhatsapp, sessionDate, startTime)
  if (!tz) return ""
  return `
    <div style="margin-top: 12px; padding: 10px 16px; background: #fef3c7; border-radius: 8px; border-left: 4px solid #f59e0b;">
      <p style="margin: 0; color: #92400e; font-size: 12px; line-height: 1.5;">
        🌍 <strong>Fuso horário:</strong> ${tz.localTime && tz.localTime !== startTime?.substring(0, 5) ? `No seu horário (${escapeHtml(tz.countryName)}), a sessão será às <strong>${tz.localTime}</strong>.` : `Os horários são informados no horário de Brasília (Brasil).`}
      </p>
    </div>
  `
}

export function bookingConfirmedEmail(params: StatusChangeParams) {
  const safeName = escapeHtml(params.menteeName)
  const safeTopic = escapeHtml(params.topicName)
  const safeMentorName = params.mentorName ? escapeHtml(params.mentorName) : null

  const subject = `Mentoria confirmada! - ${safeTopic}`

  const rows = [
    { label: "Tema", value: safeTopic },
    { label: "Tipo", value: typeBadge(params.bookingType) },
  ]
  if (params.sessionDate) {
    rows.push({ label: "Data", value: formatDateBR(params.sessionDate) })
    rows.push({ label: "Horário", value: escapeHtml(formatTimeWithTimezone(params.sessionDate, params.startTime, params.guestWhatsapp)) })
  }
  const confirmedMeetRow = meetRow(params.googleMeetUrl)
  if (confirmedMeetRow) rows.push(confirmedMeetRow)

  const preparationItems = `
    <p style="color: #374151; font-size: 14px; margin: 0 0 12px 0; line-height: 1.6;">
      Para que nossa conversa seja leve, produtiva e realmente ajude no seu momento, seguem alguns combinados simples de preparação:
    </p>
    <ul style="color: #374151; font-size: 14px; margin: 0 0 16px 0; padding-left: 20px; line-height: 1.8;">
      <li style="margin-bottom: 10px;">
        <strong>📎 Envio de materiais (até 24h antes):</strong> Me mande por aqui seu GitHub e Portfólio (caso tenha), para análise junto ao currículo e LinkedIn já informados na sua solicitação — apenas o que você já tiver pronto, sem pressão! Se ainda não tiver algum deles, não tem problema algum, a gente estrutura juntos.
      </li>
      <li style="margin-bottom: 10px;">
        <strong>⏰ Organização do tempo:</strong> Reserve esse horário na sua agenda com uma folguinha de uns 10 minutos antes para entrar com calma, testar áudio e câmera e se desconectar da correria do dia.
      </li>
      <li style="margin-bottom: 10px;">
        <strong>🏠 Ambiente confortável:</strong> Escolha um local tranquilo, bem iluminado e reservado, onde você se sinta à vontade para conversar sem interrupções.
      </li>
      <li style="margin-bottom: 0;">
        <strong>💧 Hidratação e anotações:</strong> Já deixe um copo ou garrafa de água por perto e tenha papel e caneta (ou um bloco de notas) em mãos para anotar seus próximos passos.
      </li>
    </ul>
  `

  const signoff = safeMentorName
    ? `<p style="color: #374151; font-size: 14px; margin: 16px 0 0 0; line-height: 1.6;">Se surgir qualquer imprevisto e precisar reagendar, é só me avisar com antecedência. Nos vemos em breve! 😉</p><p style="color: #374151; font-size: 14px; margin: 8px 0 0 0;"><strong>${safeMentorName}</strong></p>`
    : `<p style="color: #374151; font-size: 14px; margin: 16px 0 0 0; line-height: 1.6;">Se surgir qualquer imprevisto e precisar reagendar, é só nos avisar com antecedência. Nos vemos em breve! 😉</p>`

  const dateInfo = params.sessionDate
    ? `no dia <strong>${formatDateBR(params.sessionDate)}</strong>, às <strong>${formatTimeWithTimezone(params.sessionDate, params.startTime, params.guestWhatsapp)}</strong>`
    : `em breve (em data a confirmar)`

  const html = baseLayout(
    "Mentoria confirmada! ✓",
    `Oi, ${safeName}! Tudo bem? ☺️`,
    `<p style="color: #374151; font-size: 14px; margin: 0 0 16px 0; line-height: 1.6;">
      Estou muito animada(o) para a nossa mentoria sobre <strong>${safeTopic}</strong>, ${dateInfo}.
    </p>` +
      preparationItems +
      infoTable(rows) +
      timezoneNote(params.guestWhatsapp, params.sessionDate, params.startTime) +
      signoff,
  )

  return { subject, html }
}

export function bookingPaymentPendingEmail(params: StatusChangeParams) {
  const safeName = escapeHtml(params.menteeName)
  const safeTopic = escapeHtml(params.topicName)

  const subject = `Pagamento pendente - Mentoria: ${safeTopic}`

  const rows = [
    { label: "Tema", value: safeTopic },
    { label: "Data", value: formatDateBR(params.sessionDate) },
    { label: "Horário", value: escapeHtml(formatTimeWithTimezone(params.sessionDate, params.startTime, params.guestWhatsapp)) },
  ]

  const html = baseLayout(
    "Pagamento pendente",
    `Olá, ${safeName}!`,
    `<p style="color: #374151; font-size: 14px; margin: 0 0 16px 0; line-height: 1.6;">
      Sua mentoria foi confirmada e está aguardando pagamento.
    </p>` +
      infoTable(rows) +
      timezoneNote(params.guestWhatsapp, params.sessionDate, params.startTime) +
      actionBox(
        `<strong>Importante:</strong> Após realizar o pagamento, envie o comprovante por WhatsApp ou responda este email para confirmarmos.`,
      ),
  )

  return { subject, html }
}

export function bookingScheduledEmail(params: StatusChangeParams) {
  const safeName = escapeHtml(params.menteeName)
  const safeTopic = escapeHtml(params.topicName)
  const safeDate = formatDateBR(params.sessionDate)
  const safeTime = escapeHtml(formatTimeWithTimezone(params.sessionDate, params.startTime, params.guestWhatsapp))
  const safeMentorName = params.mentorName ? escapeHtml(params.mentorName) : null

  const subject = `Mentoria agendada! - ${safeTopic}`

  const meetLink = params.googleMeetUrl
    ? ` — <a href="${escapeHtml(params.googleMeetUrl)}" style="color: ${BRAND_PRIMARY}; text-decoration: none;">entrar na reunião</a>`
    : ""

  const rows = [
    { label: "Tema", value: safeTopic },
    { label: "Data", value: safeDate },
    { label: "Horário", value: safeTime },
  ]
  const scheduledMeetRow = meetRow(params.googleMeetUrl)
  if (scheduledMeetRow) rows.push(scheduledMeetRow)

  const preparationItems = `
    <p style="color: #374151; font-size: 14px; margin: 0 0 12px 0; line-height: 1.6;">
      Para que nossa conversa seja leve, produtiva e realmente ajude no seu momento, seguem alguns combinados simples de preparação:
    </p>
    <ul style="color: #374151; font-size: 14px; margin: 0 0 16px 0; padding-left: 20px; line-height: 1.8;">
      <li style="margin-bottom: 10px;">
        <strong>📎 Envio de materiais (até 24h antes):</strong> Me mande por aqui seu GitHub e Portfólio (caso tenha), para análise junto ao currículo e LinkedIn já informados na sua solicitação — apenas o que você já tiver pronto, sem pressão! Se ainda não tiver algum deles, não tem problema algum, a gente estrutura juntos.
      </li>
      <li style="margin-bottom: 10px;">
        <strong>⏰ Organização do tempo:</strong> Reserve esse horário na sua agenda com uma folguinha de uns 10 minutos antes para entrar com calma, testar áudio e câmera e se desconectar da correria do dia.
      </li>
      <li style="margin-bottom: 10px;">
        <strong>🏠 Ambiente confortável:</strong> Escolha um local tranquilo, bem iluminado e reservado, onde você se sinta à vontade para conversar sem interrupções.
      </li>
      <li style="margin-bottom: 0;">
        <strong>💧 Hidratação e anotações:</strong> Já deixe um copo ou garrafa de água por perto e tenha papel e caneta (ou um bloco de notas) em mãos para anotar seus próximos passos.
      </li>
    </ul>
  `

  const signoff = safeMentorName
    ? `<p style="color: #374151; font-size: 14px; margin: 16px 0 0 0; line-height: 1.6;">Se surgir qualquer imprevisto e precisar reagendar, é só me avisar com antecedência. Nos vemos em breve! 😉</p><p style="color: #374151; font-size: 14px; margin: 8px 0 0 0;"><strong>${safeMentorName}</strong></p>`
    : `<p style="color: #374151; font-size: 14px; margin: 16px 0 0 0; line-height: 1.6;">Se surgir qualquer imprevisto e precisar reagendar, é só nos avisar com antecedência. Nos vemos em breve! 😉</p>`

  const html = baseLayout(
    "Mentoria agendada! 📅",
    `Oi, ${safeName}! Tudo bem? ☺️`,
    `<p style="color: #374151; font-size: 14px; margin: 0 0 16px 0; line-height: 1.6;">
      Estou muito animada(o) para a nossa mentoria no dia <strong>${safeDate}</strong>, às <strong>${safeTime}</strong>${meetLink}.
    </p>` +
      preparationItems +
      infoTable(rows) +
      timezoneNote(params.guestWhatsapp, params.sessionDate, params.startTime) +
      signoff,
  )

  return { subject, html }
}

export function bookingCompletedEmail(params: StatusChangeParams) {
  const safeName = escapeHtml(params.menteeName)
  const safeTopic = escapeHtml(params.topicName)

  const subject = `Mentoria concluída - ${safeTopic}`

  const html = baseLayout(
    "Mentoria concluída! 🎉",
    `Olá, ${safeName}!`,
    `<p style="color: #374151; font-size: 14px; margin: 0 0 16px 0; line-height: 1.6;">
      Obrigado por participar da mentoria sobre <strong>${safeTopic}</strong>!
    </p>
    <p style="color: #374151; font-size: 14px; margin: 0 0 16px 0; line-height: 1.6;">
      Espero que a sessão tenha sido útil. Se tiver mais dúvidas ou quiser agendar outra mentoria, acesse a plataforma.
    </p>` +
      actionBox(
        `<strong>Feedback:</strong> Sua opinião é importante! Responda este email com sugestões ou comentários sobre a sessão.`,
      ),
  )

  return { subject, html }
}

export function bookingCancelledEmail(params: StatusChangeParams) {
  const safeName = escapeHtml(params.menteeName)
  const safeTopic = escapeHtml(params.topicName)

  const subject = `Mentoria cancelada - ${safeTopic}`

  const html = baseLayout(
    "Mentoria cancelada",
    `Olá, ${safeName}!`,
    `<p style="color: #374151; font-size: 14px; margin: 0 0 16px 0; line-height: 1.6;">
      Infelizmente, a mentoria sobre <strong>${safeTopic}</strong>${params.sessionDate ? ` do dia ${formatDateBR(params.sessionDate)}` : ""} foi cancelada.
    </p>` +
      actionBox(
        `<strong>Quer reagendar?</strong> Acesse a plataforma e solicite uma nova mentoria. Estamos à disposição!`,
      ),
  )

  return { subject, html }
}

// ---------------------------------------------------------------------------
// Email com link para criar ou redefinir a senha de Minhas Mentorias
// ---------------------------------------------------------------------------

interface PasswordLinkParams {
  link: string
  minutesValid: number
}

export function passwordLinkEmail(params: PasswordLinkParams) {
  const subject = `Defina sua senha - Minhas Mentorias`
  const safeLink = escapeHtml(params.link)

  const html = baseLayout(
    "Defina sua senha",
    "Crie ou redefina a senha de acesso às suas mentorias",
    `<p style="color: #374151; font-size: 14px; margin: 0 0 20px 0; line-height: 1.6;">
        Clique no botão abaixo para definir a senha que você usará para entrar em Minhas Mentorias.
      </p>
      <p style="margin: 0 0 20px 0; text-align: center;">
        <a href="${safeLink}" style="display: inline-block; background: ${BRAND_PRIMARY}; color: #ffffff; padding: 14px 28px; border-radius: 8px; font-size: 15px; font-weight: 600; text-decoration: none;">Definir minha senha</a>
      </p>
      <p style="color: #6b7280; font-size: 12px; margin: 0; line-height: 1.6; word-break: break-all;">
        Se o botão não funcionar, copie e cole no navegador: ${safeLink}
      </p>` +
      actionBox(
        `<strong>Importante:</strong> Este link vale por ${params.minutesValid} minutos e só pode ser usado uma vez. Não compartilhe com ninguém. Se você não fez esta solicitação, ignore este e-mail.`,
      ),
  )

  return { subject, html }
}

// ---------------------------------------------------------------------------
// Notificação para o ADMIN quando recebe feedback de empresa
// ---------------------------------------------------------------------------

const FEEDBACK_CATEGORY_LABELS: Record<string, string> = {
  salario_baixo: "Salário baixo",
  processo_longo: "Processo seletivo longo",
  nao_confiavel: "Não confiável",
  processos_inexistentes: "Processos inexistentes",
  outro: "Outro",
}

interface CompanyFeedbackNotificationParams {
  company: string
  category: string
  comment?: string | null
  userName?: string | null
  userEmail?: string | null
  adminUrl: string
}

export function companyFeedbackNotificationEmail(params: CompanyFeedbackNotificationParams) {
  const safeCompany = escapeHtml(params.company)
  const categoryLabel = FEEDBACK_CATEGORY_LABELS[params.category] || params.category

  const subject = `Novo feedback de empresa - ${safeCompany}`

  const rows = [
    { label: "Empresa", value: `<strong>${safeCompany}</strong>` },
    { label: "Categoria", value: escapeHtml(categoryLabel) },
    { label: "Enviado por", value: escapeHtml(params.userName || params.userEmail || "Anônimo") },
  ]

  if (params.comment) {
    rows.push({ label: "Comentário", value: escapeHtml(params.comment) })
  }

  const html = baseLayout(
    "Novo feedback de empresa",
    "Um usuário reportou uma empresa no painel de vagas",
    infoTable(rows) +
      actionBox(
        `<strong>Ação recomendada:</strong> Acesse o <a href="${escapeHtml(params.adminUrl)}" style="color: #00489f; text-decoration: underline;">painel administrativo</a> para analisar o feedback e decidir se as vagas da empresa devem ser removidas.`,
      ),
  )

  return { subject, html }
}

// ---------------------------------------------------------------------------
// Grupos de conversação
// ---------------------------------------------------------------------------

function paragraph(text: string) {
  return `<p style="color: #374151; font-size: 15px; margin: 0 0 20px 0; line-height: 1.6;">${text}</p>`
}

function linkButton(label: string, link: string) {
  const safeLink = escapeHtml(link)
  return `
    <p style="margin: 0 0 20px 0; text-align: center;">
      <a href="${safeLink}" style="display: inline-block; background: ${BRAND_PRIMARY}; color: #ffffff; padding: 14px 28px; border-radius: 8px; font-size: 15px; font-weight: 600; text-decoration: none;">${label}</a>
    </p>
    <p style="color: #6b7280; font-size: 12px; margin: 0; line-height: 1.6; word-break: break-all;">
      Se o botão não funcionar, copie e cole no navegador: ${safeLink}
    </p>`
}

export function groupRequestReceivedEmail({ name, groupName }: { name: string; groupName: string }) {
  return {
    subject: `Recebemos seu pedido - ${groupName}`,
    html: baseLayout(
      "Recebemos seu pedido",
      escapeHtml(groupName),
      paragraph(
        `Olá, ${escapeHtml(name)}! Seu pedido para participar está em análise. A resposta chega neste e-mail.`,
      ) + actionBox("As vagas são limitadas, e o pedido ainda não garante a sua."),
    ),
  }
}

export function groupRequestToResponsibleEmail(params: {
  name: string
  groupName: string
  link: string
}) {
  return {
    subject: `Novo pedido - ${params.groupName}`,
    html: baseLayout(
      "Novo pedido para participar",
      escapeHtml(params.groupName),
      paragraph(`${escapeHtml(params.name)} quer participar do grupo.`) +
        linkButton("Analisar pedido", params.link),
    ),
  }
}

export function groupApprovedEmail(params: {
  name: string
  groupName: string
  link: string
  /** Validade do link de senha; null para quem já tem senha. */
  passwordLinkDays: number | null
}) {
  const { name, groupName, link, passwordLinkDays } = params
  return {
    subject: `Você foi aprovado(a) - ${groupName}`,
    html: baseLayout(
      "Seu pedido foi aprovado",
      escapeHtml(groupName),
      paragraph(
        passwordLinkDays
          ? `Olá, ${escapeHtml(name)}! Defina sua senha para acessar o convite do grupo no WhatsApp.`
          : `Olá, ${escapeHtml(name)}! Entre com seu e-mail e sua senha para acessar o convite do grupo no WhatsApp.`,
      ) +
        linkButton(passwordLinkDays ? "Definir minha senha" : "Entrar", link) +
        actionBox(
          passwordLinkDays
            ? `Este link vale por ${passwordLinkDays} dias e só pode ser usado uma vez. Guarde sua senha: você vai usá-la para confirmar presença nos encontros.`
            : "Você vai usar o mesmo e-mail e a mesma senha para confirmar presença nos encontros.",
        ),
    ),
  }
}

export function groupRejectedEmail({ name, groupName }: { name: string; groupName: string }) {
  return {
    subject: `Sobre seu pedido - ${groupName}`,
    html: baseLayout(
      "Sobre seu pedido",
      escapeHtml(groupName),
      paragraph(
        `Olá, ${escapeHtml(name)}! Agradecemos seu interesse. Desta vez não conseguimos incluir você no grupo. Você pode fazer um novo pedido quando quiser.`,
      ),
    ),
  }
}

interface GroupEventEmail {
  name: string
  title: string
  groupName: string
  when: string
  /** Local do presencial; null no online. */
  where: string | null
  link: string
}

export function groupEventConfirmedEmail(params: GroupEventEmail & { meetingUrl: string | null }) {
  const { name, title, groupName, when, where, link, meetingUrl } = params
  const rows = [
    { label: "Grupo", value: escapeHtml(groupName) },
    { label: "Quando", value: escapeHtml(when) },
  ]
  if (where) rows.push({ label: "Onde", value: escapeHtml(where) })
  return {
    subject: `Evento confirmado - ${title}`,
    html: baseLayout(
      "Evento confirmado",
      escapeHtml(title),
      paragraph(`Olá, ${escapeHtml(name)}! O encontro vai acontecer, e seu check-in está feito.`) +
        infoTable(rows) +
        linkButton(meetingUrl ? "Entrar na reunião" : "Ver o evento", meetingUrl ?? link),
    ),
  }
}

export function groupEventCancelledEmail(params: GroupEventEmail & { reason: string }) {
  const { name, title, groupName, when, reason } = params
  return {
    subject: `Evento cancelado - ${title}`,
    html: baseLayout(
      "Evento cancelado",
      escapeHtml(title),
      paragraph(`Olá, ${escapeHtml(name)}! Este encontro não vai acontecer.`) +
        infoTable([
          { label: "Grupo", value: escapeHtml(groupName) },
          { label: "Era para", value: escapeHtml(when) },
          { label: "Motivo", value: escapeHtml(reason) },
        ]),
    ),
  }
}

export function groupEventChangedEmail(params: GroupEventEmail & { needsCheckin: boolean }) {
  const { name, title, groupName, when, where, link, needsCheckin } = params
  const rows = [
    { label: "Grupo", value: escapeHtml(groupName) },
    { label: "Quando", value: escapeHtml(when) },
  ]
  if (where) rows.push({ label: "Onde", value: escapeHtml(where) })
  return {
    subject: `Evento alterado - ${title}`,
    html: baseLayout(
      "Evento alterado",
      escapeHtml(title),
      paragraph(
        needsCheckin
          ? `Olá, ${escapeHtml(name)}! A data ou a forma do encontro mudou. Seu check-in anterior não vale mais: faça um novo se puder participar.`
          : `Olá, ${escapeHtml(name)}! O local do encontro mudou. Seu check-in continua valendo.`,
      ) +
        infoTable(rows) +
        linkButton("Ver o evento", link),
    ),
  }
}
