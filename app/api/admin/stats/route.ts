import { NextResponse } from "next/server"
import { and, count, countDistinct, desc, eq, gte, inArray, sql } from "drizzle-orm"
import { requireMentorAccess, getMentorId } from "@/lib/utils/auth"
import {
  ads,
  auditLogs,
  bookings,
  contentItems,
  contentViews,
  db,
  jobActions,
  jobs,
  mentorTopics,
  mentoringTopics,
  pageEvents,
  pageShares,
  paidMentorships,
  payments,
  profiles,
} from "@/lib/db"
import type {
  AdminStats,
  AdminStatsTimeSeries,
  MenteesByOrigin,
  MostRequestedMentorship,
  PeriodValues,
  TopContent,
  TopJob,
  ToolPeriodStats,
  TopicRanking,
} from "@/lib/types/database"

function rate(numerator: number, denominator: number): number {
  if (!denominator) return 0
  return Math.round((numerator / denominator) * 1000) / 10 // 1 casa decimal
}

function pv(today: number, week: number, month: number, prevMonth: number): PeriodValues {
  return { today, week, month, prevMonth }
}

export async function GET(request: Request) {
  try {
    const profile = await requireMentorAccess()
    const mentorId = getMentorId(profile)

    const url = new URL(request.url)
    const filterMentorId = profile.role === "admin"
      ? url.searchParams.get("mentorId") || mentorId
      : mentorId

    const mentorFilter = eq(bookings.mentorId, filterMentorId)
    const monthStart = new Date()
    monthStart.setDate(1)
    monthStart.setHours(0, 0, 0, 0)

    // Limites de período no fuso de São Paulo (UTC-3, sem horário de verão), para que
    // "hoje/semana/mês" reflitam o dia civil do Brasil e não o do servidor (UTC).
    const SP_OFFSET_MS = 3 * 60 * 60 * 1000
    const DAY_MS = 24 * 60 * 60 * 1000
    const nowSp = new Date(Date.now() - SP_OFFSET_MS)
    const visitsDayStart = new Date(
      Date.UTC(nowSp.getUTCFullYear(), nowSp.getUTCMonth(), nowSp.getUTCDate()) + SP_OFFSET_MS,
    )
    // Semana começando na segunda-feira (0 = segunda ... 6 = domingo)
    const daysSinceMonday = (nowSp.getUTCDay() + 6) % 7
    const visitsWeekStart = new Date(visitsDayStart.getTime() - daysSinceMonday * DAY_MS)
    const visitsMonthStart = new Date(
      Date.UTC(nowSp.getUTCFullYear(), nowSp.getUTCMonth(), 1) + SP_OFFSET_MS,
    )
    const prevMonthStart = new Date(
      Date.UTC(nowSp.getUTCFullYear(), nowSp.getUTCMonth() - 1, 1) + SP_OFFSET_MS,
    )
    const prevMonthEnd = visitsMonthStart
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000)

    const [
      totalBookings,
      pendingBookings,
      totalMentees,
      pendingJobs,
      publishedContent,
      completedBookings,
      reportedJobs,
      totalApplications,
      totalPageShares,
      totalContentShares,
      totalJobShares,
      resumeToolUses,
      linkedinToolUses,
      opportunityToolUses,
      resumeJobToolUses,
      adsAgg,
      paidAgg,
      monthlyRevenueAgg,
      totalRevenueAgg,
      newMenteesAgg,
      publicVisitsAgg,
      publicClicksAgg,
      visitsTodayAgg,
      visitsWeekAgg,
      visitsMonthAgg,
      mostRequestedPaidRows,
      bookingsTs,
      revenueTs,
      pageEventsTs,
      toolClicksTs,
      toolUsesTs,
      newMenteesTs,
      visitsLastHourAgg,
      jobsUniqueVisitorsAgg,
      menteesByOriginRows,
    ] = await Promise.all([
      db.select({ value: count() }).from(bookings).where(mentorFilter),
      db.select({ value: count() }).from(bookings).where(and(eq(bookings.status, "pending"), mentorFilter)),
      db.select({ value: countDistinct(bookings.menteeId) }).from(bookings).where(mentorFilter),
      db.select({ value: count() }).from(jobs).where(eq(jobs.status, "pending")),
      db.select({ value: count() }).from(contentItems).where(eq(contentItems.isPublished, true)),
      db.select({ value: count() }).from(bookings).where(and(eq(bookings.status, "completed"), mentorFilter)),
      db.select({ value: countDistinct(jobActions.jobId) }).from(jobActions).where(inArray(jobActions.actionType, ["link_issue", "closed"])),
      db.select({ value: count() }).from(jobActions).where(eq(jobActions.actionType, "applied")),
      db.select({ value: sql<number>`coalesce(sum(${pageShares.shareCount}), 0)::int` }).from(pageShares),
      db.select({ value: sql<number>`coalesce(sum(${contentItems.shareCount}), 0)::int` }).from(contentItems),
      db.select({ value: sql<number>`coalesce(sum(${jobs.shareCount}), 0)::int` }).from(jobs),
      db.select({ value: count() }).from(auditLogs).where(eq(auditLogs.action, "resume_ai_improved")),
      db.select({ value: count() }).from(auditLogs).where(eq(auditLogs.action, "linkedin_ai_analyzed")),
      db.select({ value: count() }).from(auditLogs).where(eq(auditLogs.action, "minhas_mentorias_opportunity_created")),
      db.select({ value: count() }).from(auditLogs).where(eq(auditLogs.action, "minhas_mentorias_resume_job_created")),
      // Conversão de anúncios (global)
      db.select({
        views: sql<number>`coalesce(sum(${ads.viewCount}), 0)::int`,
        clicks: sql<number>`coalesce(sum(${ads.clickCount}), 0)::int`,
      }).from(ads),
      // Conversão de mentorias pagas (global)
      db.select({
        views: sql<number>`coalesce(sum(${paidMentorships.viewCount}), 0)::int`,
        clicks: sql<number>`coalesce(sum(${paidMentorships.clickCount}), 0)::int`,
      }).from(paidMentorships),
      // Receita confirmada no mês atual
      db.select({ value: sql<number>`coalesce(sum(${payments.amountCents}), 0)::int` })
        .from(payments)
        .where(and(eq(payments.status, "confirmed"), gte(payments.paidAt, monthStart))),
      // Receita confirmada acumulada + nº de pagamentos
      db.select({
        total: sql<number>`coalesce(sum(${payments.amountCents}), 0)::int`,
        countConfirmed: count(),
      }).from(payments).where(eq(payments.status, "confirmed")),
      // Novos mentorados no mês (por primeiro agendamento criado no mês, filtrado por mentor)
      db.select({ value: countDistinct(bookings.menteeId) })
        .from(bookings)
        .where(and(mentorFilter, gte(bookings.createdAt, monthStart))),
      // Visitas na página pública
      db.select({ value: count() }).from(pageEvents).where(eq(pageEvents.eventType, "visit")),
      // Clicks na página pública
      db.select({ value: count() }).from(pageEvents).where(eq(pageEvents.eventType, "click")),
      // Visitas por período (fuso de São Paulo)
      db.select({ value: count() }).from(pageEvents)
        .where(and(eq(pageEvents.eventType, "visit"), gte(pageEvents.createdAt, visitsDayStart))),
      db.select({ value: count() }).from(pageEvents)
        .where(and(eq(pageEvents.eventType, "visit"), gte(pageEvents.createdAt, visitsWeekStart))),
      db.select({ value: count() }).from(pageEvents)
        .where(and(eq(pageEvents.eventType, "visit"), gte(pageEvents.createdAt, visitsMonthStart))),
      // Mentoria paga mais pedida (por nº de bookings)
      db.select({
        name: paidMentorships.title,
        bookingCount: count(bookings.id),
      })
        .from(paidMentorships)
        .leftJoin(bookings, eq(bookings.paidMentorshipId, paidMentorships.id))
        .groupBy(paidMentorships.id, paidMentorships.title)
        .orderBy(desc(count(bookings.id)))
        .limit(1),
      // --- Time series: bookings por período ---
      db.select({
        completedToday: sql<number>`count(*) filter (where ${bookings.status} = 'completed' and ${bookings.createdAt} >= ${visitsDayStart})`,
        completedWeek: sql<number>`count(*) filter (where ${bookings.status} = 'completed' and ${bookings.createdAt} >= ${visitsWeekStart})`,
        completedMonth: sql<number>`count(*) filter (where ${bookings.status} = 'completed' and ${bookings.createdAt} >= ${visitsMonthStart})`,
        completedPrev: sql<number>`count(*) filter (where ${bookings.status} = 'completed' and ${bookings.createdAt} >= ${prevMonthStart} and ${bookings.createdAt} < ${prevMonthEnd})`,
        pendingToday: sql<number>`count(*) filter (where ${bookings.status} = 'pending' and ${bookings.createdAt} >= ${visitsDayStart})`,
        pendingWeek: sql<number>`count(*) filter (where ${bookings.status} = 'pending' and ${bookings.createdAt} >= ${visitsWeekStart})`,
        pendingMonth: sql<number>`count(*) filter (where ${bookings.status} = 'pending' and ${bookings.createdAt} >= ${visitsMonthStart})`,
        pendingPrev: sql<number>`count(*) filter (where ${bookings.status} = 'pending' and ${bookings.createdAt} >= ${prevMonthStart} and ${bookings.createdAt} < ${prevMonthEnd})`,
        menteesToday: sql<number>`count(distinct ${bookings.menteeId}) filter (where ${bookings.createdAt} >= ${visitsDayStart})`,
        menteesWeek: sql<number>`count(distinct ${bookings.menteeId}) filter (where ${bookings.createdAt} >= ${visitsWeekStart})`,
        menteesMonth: sql<number>`count(distinct ${bookings.menteeId}) filter (where ${bookings.createdAt} >= ${visitsMonthStart})`,
        menteesPrev: sql<number>`count(distinct ${bookings.menteeId}) filter (where ${bookings.createdAt} >= ${prevMonthStart} and ${bookings.createdAt} < ${prevMonthEnd})`,
        totalToday: sql<number>`count(*) filter (where ${bookings.createdAt} >= ${visitsDayStart})`,
        totalWeek: sql<number>`count(*) filter (where ${bookings.createdAt} >= ${visitsWeekStart})`,
        totalMonth: sql<number>`count(*) filter (where ${bookings.createdAt} >= ${visitsMonthStart})`,
        totalPrev: sql<number>`count(*) filter (where ${bookings.createdAt} >= ${prevMonthStart} and ${bookings.createdAt} < ${prevMonthEnd})`,
      }).from(bookings).where(mentorFilter),
      // --- Time series: receita por período ---
      db.select({
        revenueToday: sql<number>`coalesce(sum(${payments.amountCents}) filter (where ${payments.paidAt} >= ${visitsDayStart}), 0)::int`,
        revenueWeek: sql<number>`coalesce(sum(${payments.amountCents}) filter (where ${payments.paidAt} >= ${visitsWeekStart}), 0)::int`,
        revenueMonth: sql<number>`coalesce(sum(${payments.amountCents}) filter (where ${payments.paidAt} >= ${visitsMonthStart}), 0)::int`,
        revenuePrev: sql<number>`coalesce(sum(${payments.amountCents}) filter (where ${payments.paidAt} >= ${prevMonthStart} and ${payments.paidAt} < ${prevMonthEnd}), 0)::int`,
      }).from(payments).where(eq(payments.status, "confirmed")),
      // --- Time series: pageEvents (visitas e cliques públicos) por período ---
      db.select({
        visitsToday: sql<number>`count(*) filter (where ${pageEvents.eventType} = 'visit' and ${pageEvents.createdAt} >= ${visitsDayStart})`,
        visitsWeek: sql<number>`count(*) filter (where ${pageEvents.eventType} = 'visit' and ${pageEvents.createdAt} >= ${visitsWeekStart})`,
        visitsMonth: sql<number>`count(*) filter (where ${pageEvents.eventType} = 'visit' and ${pageEvents.createdAt} >= ${visitsMonthStart})`,
        visitsPrev: sql<number>`count(*) filter (where ${pageEvents.eventType} = 'visit' and ${pageEvents.createdAt} >= ${prevMonthStart} and ${pageEvents.createdAt} < ${prevMonthEnd})`,
        clicksToday: sql<number>`count(*) filter (where ${pageEvents.eventType} = 'click' and ${pageEvents.createdAt} >= ${visitsDayStart})`,
        clicksWeek: sql<number>`count(*) filter (where ${pageEvents.eventType} = 'click' and ${pageEvents.createdAt} >= ${visitsWeekStart})`,
        clicksMonth: sql<number>`count(*) filter (where ${pageEvents.eventType} = 'click' and ${pageEvents.createdAt} >= ${visitsMonthStart})`,
        clicksPrev: sql<number>`count(*) filter (where ${pageEvents.eventType} = 'click' and ${pageEvents.createdAt} >= ${prevMonthStart} and ${pageEvents.createdAt} < ${prevMonthEnd})`,
        newMenteesToday: sql<number>`count(*) filter (where ${pageEvents.eventType} = 'visit' and ${pageEvents.createdAt} >= ${visitsDayStart})`,
      }).from(pageEvents),
      // --- Time series: tool views (pageEvents tool_view) por ferramenta e período ---
      db.select({
        resumeClicksToday: sql<number>`count(*) filter (where ${pageEvents.target} = 'resume' and ${pageEvents.createdAt} >= ${visitsDayStart})`,
        resumeClicksWeek: sql<number>`count(*) filter (where ${pageEvents.target} = 'resume' and ${pageEvents.createdAt} >= ${visitsWeekStart})`,
        resumeClicksMonth: sql<number>`count(*) filter (where ${pageEvents.target} = 'resume' and ${pageEvents.createdAt} >= ${visitsMonthStart})`,
        resumeClicksPrev: sql<number>`count(*) filter (where ${pageEvents.target} = 'resume' and ${pageEvents.createdAt} >= ${prevMonthStart} and ${pageEvents.createdAt} < ${prevMonthEnd})`,
        linkedinClicksToday: sql<number>`count(*) filter (where ${pageEvents.target} = 'linkedin' and ${pageEvents.createdAt} >= ${visitsDayStart})`,
        linkedinClicksWeek: sql<number>`count(*) filter (where ${pageEvents.target} = 'linkedin' and ${pageEvents.createdAt} >= ${visitsWeekStart})`,
        linkedinClicksMonth: sql<number>`count(*) filter (where ${pageEvents.target} = 'linkedin' and ${pageEvents.createdAt} >= ${visitsMonthStart})`,
        linkedinClicksPrev: sql<number>`count(*) filter (where ${pageEvents.target} = 'linkedin' and ${pageEvents.createdAt} >= ${prevMonthStart} and ${pageEvents.createdAt} < ${prevMonthEnd})`,
      }).from(pageEvents).where(eq(pageEvents.eventType, "tool_view")),
      // --- Time series: tool uses (auditLogs) por ferramenta e período ---
      db.select({
        resumeUsesToday: sql<number>`count(*) filter (where ${auditLogs.action} = 'resume_ai_improved' and ${auditLogs.createdAt} >= ${visitsDayStart})`,
        resumeUsesWeek: sql<number>`count(*) filter (where ${auditLogs.action} = 'resume_ai_improved' and ${auditLogs.createdAt} >= ${visitsWeekStart})`,
        resumeUsesMonth: sql<number>`count(*) filter (where ${auditLogs.action} = 'resume_ai_improved' and ${auditLogs.createdAt} >= ${visitsMonthStart})`,
        resumeUsesPrev: sql<number>`count(*) filter (where ${auditLogs.action} = 'resume_ai_improved' and ${auditLogs.createdAt} >= ${prevMonthStart} and ${auditLogs.createdAt} < ${prevMonthEnd})`,
        linkedinUsesToday: sql<number>`count(*) filter (where ${auditLogs.action} = 'linkedin_ai_analyzed' and ${auditLogs.createdAt} >= ${visitsDayStart})`,
        linkedinUsesWeek: sql<number>`count(*) filter (where ${auditLogs.action} = 'linkedin_ai_analyzed' and ${auditLogs.createdAt} >= ${visitsWeekStart})`,
        linkedinUsesMonth: sql<number>`count(*) filter (where ${auditLogs.action} = 'linkedin_ai_analyzed' and ${auditLogs.createdAt} >= ${visitsMonthStart})`,
        linkedinUsesPrev: sql<number>`count(*) filter (where ${auditLogs.action} = 'linkedin_ai_analyzed' and ${auditLogs.createdAt} >= ${prevMonthStart} and ${auditLogs.createdAt} < ${prevMonthEnd})`,
      }).from(auditLogs).where(inArray(auditLogs.action, ["resume_ai_improved", "linkedin_ai_analyzed"])),
      // --- Time series: novos mentorados por período (bookings) ---
      db.select({
        newMenteesToday: sql<number>`count(distinct ${bookings.menteeId}) filter (where ${bookings.createdAt} >= ${visitsDayStart})`,
        newMenteesWeek: sql<number>`count(distinct ${bookings.menteeId}) filter (where ${bookings.createdAt} >= ${visitsWeekStart})`,
        newMenteesMonth: sql<number>`count(distinct ${bookings.menteeId}) filter (where ${bookings.createdAt} >= ${visitsMonthStart})`,
        newMenteesPrev: sql<number>`count(distinct ${bookings.menteeId}) filter (where ${bookings.createdAt} >= ${prevMonthStart} and ${bookings.createdAt} < ${prevMonthEnd})`,
      }).from(bookings).where(mentorFilter),
      // Visitas na última hora
      db.select({ value: count() }).from(pageEvents)
        .where(and(eq(pageEvents.eventType, "visit"), gte(pageEvents.createdAt, oneHourAgo))),
      // Visitantes únicos do portal de vagas (/jobs) por período
      db.select({
        total: countDistinct(pageEvents.visitorHash),
        today: sql<number>`count(distinct ${pageEvents.visitorHash}) filter (where ${pageEvents.createdAt} >= ${visitsDayStart})`,
        week: sql<number>`count(distinct ${pageEvents.visitorHash}) filter (where ${pageEvents.createdAt} >= ${visitsWeekStart})`,
        month: sql<number>`count(distinct ${pageEvents.visitorHash}) filter (where ${pageEvents.createdAt} >= ${visitsMonthStart})`,
      }).from(pageEvents)
        .where(and(eq(pageEvents.eventType, "visit"), eq(pageEvents.path, "/jobs"))),
      // Mentorados por origem (origin_category)
      db.select({
        origin: profiles.originCategory,
        count: count(),
      })
        .from(profiles)
        .where(and(
          eq(profiles.role, "mentee"),
          sql`${profiles.originCategory} is not null`,
        ))
        .groupBy(profiles.originCategory)
        .orderBy(desc(count())),
    ])

    const pageSharesTotal = totalPageShares[0]?.value || 0
    const contentSharesTotal = totalContentShares[0]?.value || 0
    const jobSharesTotal = totalJobShares[0]?.value || 0
    const minhasMentoriasResumeToolUses = resumeToolUses[0]?.value || 0
    const minhasMentoriasLinkedinToolUses = linkedinToolUses[0]?.value || 0
    const minhasMentoriasOpportunityToolUses = opportunityToolUses[0]?.value || 0
    const minhasMentoriasResumeJobToolUses = resumeJobToolUses[0]?.value || 0

    const totalBookingsValue = totalBookings[0]?.value || 0
    const completedBookingsValue = completedBookings[0]?.value || 0
    const adsViews = adsAgg[0]?.views || 0
    const adsClicks = adsAgg[0]?.clicks || 0
    const paidViews = paidAgg[0]?.views || 0
    const paidClicks = paidAgg[0]?.clicks || 0
    const totalRevenueCents = totalRevenueAgg[0]?.total || 0
    const confirmedPaymentsCount = totalRevenueAgg[0]?.countConfirmed || 0
    const publicVisits = publicVisitsAgg[0]?.value || 0
    const publicClicks = publicClicksAgg[0]?.value || 0
    const visitsToday = visitsTodayAgg[0]?.value || 0
    const visitsThisWeek = visitsWeekAgg[0]?.value || 0
    const visitsThisMonth = visitsMonthAgg[0]?.value || 0
    const visitsLastHour = visitsLastHourAgg[0]?.value || 0

    const menteesByOrigin: MenteesByOrigin[] = menteesByOriginRows
      .filter((r) => r.origin !== null)
      .map((r) => ({ origin: r.origin!, count: r.count }))

    const mostRequestedPaidRow = mostRequestedPaidRows[0]
    const mostRequestedPaid: MostRequestedMentorship | null =
      mostRequestedPaidRow && mostRequestedPaidRow.bookingCount > 0
        ? { name: mostRequestedPaidRow.name, count: mostRequestedPaidRow.bookingCount }
        : null

    const topicRankingRows = await db
      .select({
        topicId: mentoringTopics.id,
        topicName: mentoringTopics.name,
        category: mentoringTopics.category,
        bookingCount: count(bookings.id),
      })
      .from(mentorTopics)
      .innerJoin(mentoringTopics, eq(mentorTopics.topicId, mentoringTopics.id))
      .leftJoin(bookings, and(eq(bookings.topicId, mentoringTopics.id), mentorFilter))
      .where(and(eq(mentoringTopics.isActive, true), eq(mentorTopics.mentorId, filterMentorId)))
      .groupBy(mentoringTopics.id, mentoringTopics.name, mentoringTopics.category)
      .orderBy(desc(count(bookings.id)))

    const topicRanking: TopicRanking[] = topicRankingRows.map((row) => ({
      topicId: row.topicId,
      topicName: row.topicName,
      category: row.category as "free" | "paid",
      bookingCount: row.bookingCount,
    }))

    const topFree = topicRanking.find((t) => t.category === "free" && t.bookingCount > 0)
    const mostRequestedFree: MostRequestedMentorship | null = topFree
      ? { name: topFree.topicName, count: topFree.bookingCount }
      : null

    // Top 5 vagas mais vistas e clicadas (acumulado)
    const topJobsRows = await db
      .select({
        id: jobs.id,
        title: jobs.title,
        company: jobs.company,
        views: jobs.viewCount,
        clicks: jobs.clickCount,
      })
      .from(jobs)
      .where(sql`${jobs.viewCount} + ${jobs.clickCount} > 0`)
      .orderBy(desc(sql`${jobs.viewCount} + ${jobs.clickCount}`))
      .limit(5)

    const topJobs: TopJob[] = topJobsRows.map((row) => ({
      id: row.id,
      title: row.title,
      company: row.company,
      views: row.views,
      clicks: row.clicks,
    }))

    // Top 5 conteúdos mais vistos hoje (fuso de São Paulo)
    const topContentTodayRows = await db
      .select({
        id: contentItems.id,
        title: contentItems.title,
        views: count(contentViews.id),
      })
      .from(contentViews)
      .innerJoin(contentItems, eq(contentItems.id, contentViews.contentId))
      .where(gte(contentViews.viewedAt, visitsDayStart))
      .groupBy(contentItems.id, contentItems.title)
      .orderBy(desc(count(contentViews.id)))
      .limit(5)

    const topContentToday: TopContent[] = topContentTodayRows.map((row) => ({
      id: row.id,
      title: row.title,
      views: row.views,
    }))

    // --- Montar time series ---
    const bts = bookingsTs[0]
    const rts = revenueTs[0]
    const pets = pageEventsTs[0]
    const tclk = toolClicksTs[0]
    const tuse = toolUsesTs[0]
    const nmts = newMenteesTs[0]

    const resumeClicks: PeriodValues = pv(
      tclk?.resumeClicksToday ?? 0, tclk?.resumeClicksWeek ?? 0,
      tclk?.resumeClicksMonth ?? 0, tclk?.resumeClicksPrev ?? 0,
    )
    const resumeUses: PeriodValues = pv(
      tuse?.resumeUsesToday ?? 0, tuse?.resumeUsesWeek ?? 0,
      tuse?.resumeUsesMonth ?? 0, tuse?.resumeUsesPrev ?? 0,
    )
    const linkedinClicks: PeriodValues = pv(
      tclk?.linkedinClicksToday ?? 0, tclk?.linkedinClicksWeek ?? 0,
      tclk?.linkedinClicksMonth ?? 0, tclk?.linkedinClicksPrev ?? 0,
    )
    const linkedinUses: PeriodValues = pv(
      tuse?.linkedinUsesToday ?? 0, tuse?.linkedinUsesWeek ?? 0,
      tuse?.linkedinUsesMonth ?? 0, tuse?.linkedinUsesPrev ?? 0,
    )

    const toolPeriodStats = (clicks: PeriodValues, uses: PeriodValues): ToolPeriodStats => ({
      clicks,
      uses,
    })

    const visitsTs: PeriodValues = pv(
      pets?.visitsToday ?? 0, pets?.visitsWeek ?? 0,
      pets?.visitsMonth ?? 0, pets?.visitsPrev ?? 0,
    )
    const clicksTs: PeriodValues = pv(
      pets?.clicksToday ?? 0, pets?.clicksWeek ?? 0,
      pets?.clicksMonth ?? 0, pets?.clicksPrev ?? 0,
    )

    const timeSeries: AdminStatsTimeSeries = {
      mentorias: {
        completed: pv(bts?.completedToday ?? 0, bts?.completedWeek ?? 0, bts?.completedMonth ?? 0, bts?.completedPrev ?? 0),
        pending: pv(bts?.pendingToday ?? 0, bts?.pendingWeek ?? 0, bts?.pendingMonth ?? 0, bts?.pendingPrev ?? 0),
        mentees: pv(bts?.menteesToday ?? 0, bts?.menteesWeek ?? 0, bts?.menteesMonth ?? 0, bts?.menteesPrev ?? 0),
        total: pv(bts?.totalToday ?? 0, bts?.totalWeek ?? 0, bts?.totalMonth ?? 0, bts?.totalPrev ?? 0),
      },
      receita: {
        revenueCents: pv(rts?.revenueToday ?? 0, rts?.revenueWeek ?? 0, rts?.revenueMonth ?? 0, rts?.revenuePrev ?? 0),
        paidConversion: pv(0, 0, rate(paidClicks, paidViews), 0),
      },
      publico: {
        visits: visitsTs,
        clicks: clicksTs,
        newMentees: pv(nmts?.newMenteesToday ?? 0, nmts?.newMenteesWeek ?? 0, nmts?.newMenteesMonth ?? 0, nmts?.newMenteesPrev ?? 0),
        adsConversion: pv(0, 0, rate(adsClicks, adsViews), 0),
      },
      ferramentas: {
        resume: toolPeriodStats(resumeClicks, resumeUses),
        linkedin: toolPeriodStats(linkedinClicks, linkedinUses),
      },
    }

    const stats: AdminStats = {
      totalBookings: totalBookingsValue,
      pendingBookings: pendingBookings[0]?.value || 0,
      totalMentees: totalMentees[0]?.value || 0,
      pendingJobs: pendingJobs[0]?.value || 0,
      publishedContent: publishedContent[0]?.value || 0,
      completedBookings: completedBookingsValue,
      reportedJobs: reportedJobs[0]?.value || 0,
      totalApplications: totalApplications[0]?.value || 0,
      totalPageShares: pageSharesTotal,
      totalContentShares: contentSharesTotal,
      totalJobShares: jobSharesTotal,
      totalShares: pageSharesTotal + contentSharesTotal + jobSharesTotal,
      minhasMentoriasToolUses:
        minhasMentoriasResumeToolUses +
        minhasMentoriasLinkedinToolUses +
        minhasMentoriasOpportunityToolUses +
        minhasMentoriasResumeJobToolUses,
      minhasMentoriasResumeToolUses,
      minhasMentoriasLinkedinToolUses,
      minhasMentoriasOpportunityToolUses,
      minhasMentoriasResumeJobToolUses,
      adsConversionRate: rate(adsClicks, adsViews),
      paidConversionRate: rate(paidClicks, paidViews),
      monthlyPaidRevenueCents: monthlyRevenueAgg[0]?.value || 0,
      totalPaidRevenueCents: totalRevenueCents,
      avgTicketCents: confirmedPaymentsCount ? Math.round(totalRevenueCents / confirmedPaymentsCount) : 0,
      newMenteesThisMonth: newMenteesAgg[0]?.value || 0,
      completionRate: rate(completedBookingsValue, totalBookingsValue),
      publicVisits,
      publicClicks,
      publicConversionRate: rate(publicClicks, publicVisits),
      visitsToday,
      visitsThisWeek,
      visitsThisMonth,
      visitsLastHour,
      jobsUniqueVisitors: jobsUniqueVisitorsAgg[0]?.total || 0,
      jobsUniqueVisitorsToday: jobsUniqueVisitorsAgg[0]?.today || 0,
      jobsUniqueVisitorsWeek: jobsUniqueVisitorsAgg[0]?.week || 0,
      jobsUniqueVisitorsMonth: jobsUniqueVisitorsAgg[0]?.month || 0,
      menteesByOrigin,
      mostRequestedPaid,
      mostRequestedFree,
      timeSeries,
    }

    return NextResponse.json({ data: stats, topicRanking, topJobs, topContentToday })
  } catch (error) {
    const status = (error as { status?: number }).status || 500
    const message = (error as Error).message || "Erro interno"
    return NextResponse.json({ error: message }, { status })
  }
}
