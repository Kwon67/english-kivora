import './home.css'
import HomeMotion from '@/features/home/components/HomeMotion'
import Link from 'next/link'
import { Suspense, type CSSProperties } from 'react'
import { redirect } from 'next/navigation'
import { ArrowRight, ArrowUpRight, CalendarDays, ChevronDown, MessageCircle, RotateCcw, Sprout, Zap } from 'lucide-react'
import { type UserCefrProfile } from '@/features/cefr/lib/cefrAssessment'
import { getLearnerCefrProfile } from '@/features/cefr/lib/learnerLevel'
import { getUserBlitzBest } from '@/features/blitz/lib/weeklyBlitzLeaderboard'
import { materializeScheduledReviewReleasesForUser } from '@/app/actions'
import { ensureDailyPlanForUser } from '@/features/study/lib/ensureDailyPlan'
import { PersonalLearningSync } from '@/features/learning/components/PersonalLearningSync'
import { isAssignmentCompleted } from '@/features/game/lib/assignmentStatus'
import { getProblemWordsCount } from '@/features/review/lib/problemWordsSummary'
import {
  DEFAULT_DAILY_NEW_CARDS_LIMIT,
  DEFAULT_REVIEW_SESSION_CARD_LIMIT,
  getReviewQueueSummaryForUser,
  type ReviewQueueSummary,
} from '@/features/review/lib/reviewQueue'
import { isPlayableAssignmentGameMode } from '@/features/review/lib/reviewSchedules'
import { isAssignmentInDailyPlan } from '@/features/study/lib/routineAssignments'
import { buildLearningPath, summarizePackProgress, type CurriculumPackRow } from '@/features/study/lib/learningPath'
import { getCurriculumState, type CurriculumState } from '@/features/curriculum/lib/curriculumState'
import { loadStudyEvidence } from '@/features/study/lib/studyEvidence'
import { aggregateStudyDays, type StudyDay } from '@/features/study/lib/studyQuality'
import { buildHeatmapModel, formatHeatmapDisplayDate, HEATMAP_WEEKDAY_ROW_LABELS, HEATMAP_WEEKS_FULL } from '@/features/review/lib/activityHeatmap'
import { getFirstDayPlan } from '@/features/onboarding/lib/firstDayPlan'
import { isRecentUser } from '@/features/onboarding/lib/onboardingStatus'
import OnboardingChecklist from '@/components/onboarding/OnboardingChecklist'
import {
  resolvePrimaryHomeAction,
  type HomeAssignment,
  type HomeStreak,
} from '@/features/home/lib/primaryAction'
import {
  buildBehavior,
  buildWeekBars,
  describeBehavior,
  greetingFor,
  heatLevel,
  toActivityMap,
} from '@/features/home/lib/homeSummary'
import { createClient } from '@/lib/supabase/server'
import { APP_TIME_ZONE, getAppDateString, getAppDayStartUtcIso, shiftAppDate } from '@/lib/timezone'
import { withTimeout } from '@/lib/withTimeout'
import { logger } from '@/lib/logger'
import FirstDayGuide from './FirstDayGuide'
import HomeNotice from './HomeNotice'
import HomeRealtime from './HomeRealtime'
import CharacterAvatar from '@/features/profile/components/CharacterAvatar'
import CharacterFigure from '@/features/profile/components/CharacterFigure'
import CharacterLife from '@/features/profile/components/CharacterLife'
import { KIVORA_CHARACTERS } from '@/features/profile/characters/characters'
import { readLearnerProfile, suggestCharacter } from '@/features/profile/lib/learnerProfile'
import HomeCompanion from '@/features/home/components/HomeCompanion'
import { companionPhrases, practiceCast, type HomeMoment } from '@/features/home/lib/homeCast'
import BambooLevels from '@/features/explore/components/BambooLevels'
import BambooPlay from '@/features/explore/components/BambooPlay'
import { getBambooProgress } from '@/features/explore/lib/bambooProgress'
import { EMPTY_LEVEL_PHRASE_PROGRESS, loadLevelPhraseProgress } from '@/features/explore/lib/levelPhraseProgress'
import { normalizePackLevel } from '@/features/cefr/lib/cefrLevels'

export const dynamic = 'force-dynamic'
export const revalidate = 0
export const maxDuration = 60

const QUERY_TIMEOUT_MS = 8_000

const EMPTY_REVIEW_STATS: ReviewQueueSummary = {
  dueToday: 0,
  dueTomorrow: 0,
  newCards: 0,
  totalDue: 0,
  totalBacklogDue: 0,
  deferredDue: 0,
  totalReviews: 0,
  unseenInRoutine: 0,
  introducedToday: 0,
  newCardsLimit: DEFAULT_DAILY_NEW_CARDS_LIMIT,
  sessionLimit: DEFAULT_REVIEW_SESSION_CARD_LIMIT,
  dailyCardsReviewed: 0,
}

const FALLBACK_CEFR: UserCefrProfile = {
  level: null,
  levelName: 'Em avaliação',
  confidence: 0,
  totalInteractions: 0,
  assessing: true,
  nextLevel: 'A1',
  progressToNext: 0,
  source: 'auto',
}

const FALLBACK_CURRICULUM: CurriculumState = { currentLevel: 'A1', passed: new Map(), lastFailedAt: null }

type HomeProfile = { username: string | null; role: string | null; created_at: string | null }
type Rows<T> = { data: T | null; error: unknown }

function percent(value: number, total: number) {
  return total > 0 ? Math.max(0, Math.min(100, Math.round(value / total * 100))) : 0
}

function appHour() {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: APP_TIME_ZONE, hour: '2-digit', hourCycle: 'h23' }).format(new Date()))
}

function displayName(username: string | null | undefined) {
  const raw = username?.trim().split(/\s+/)[0]
  return raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : null
}

function rows<T>(query: PromiseLike<Rows<T>>, fallback: T): Promise<Rows<T>> {
  return withTimeout(Promise.resolve(query), QUERY_TIMEOUT_MS, { data: fallback, error: null }).catch(() => ({ data: fallback, error: null }))
}

/**
 * Início: the first screen of the signed-in app. One glance tells the student how they are doing (a sentence and
 * four numbers), what to do next (the olive card, with today's plan as a meter), where the level stands, and how the
 * week went (bars). The 12-week calendar stays folded until asked for. Every number is the student's own; the
 * comment beside each query says where it comes from.
 */
export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  // `/home?sessionComplete=true` must be its own RSC request so the numbers move right after a lesson.
  await searchParams

  const supabase = await createClient()
  const { data: { user } } = await withTimeout(
    supabase.auth.getUser(),
    QUERY_TIMEOUT_MS,
    { data: { user: null }, error: null } as unknown as Awaited<ReturnType<typeof supabase.auth.getUser>>,
  )
  if (!user) redirect('/login')

  void materializeScheduledReviewReleasesForUser(user.id).catch((error) => {
    logger.error('Failed to materialize scheduled review releases', { userId: user.id, error })
  })

  const dailyPlanPromise = withTimeout(
    ensureDailyPlanForUser(user.id, user.user_metadata).catch((error) => {
      logger.error('Failed to ensure daily plan', { userId: user.id, error })
      return null
    }),
    QUERY_TIMEOUT_MS,
    null,
  )

  const today = getAppDateString()
  const evidenceSince = getAppDayStartUtcIso(shiftAppDate(today, -(HEATMAP_WEEKS_FULL * 7 + 6)))

  const loadNumbers = (db: typeof supabase) => {
    const curriculumRead = withTimeout(getCurriculumState(user.id), QUERY_TIMEOUT_MS, FALLBACK_CURRICULUM).catch(() => FALLBACK_CURRICULUM)
    const packsRead = withTimeout(Promise.resolve(db.from('packs').select('id,name,description,level,category,curriculum_position,created_at').eq('is_public', true))
      .then(({ data }) => (data || []) as CurriculumPackRow[]), QUERY_TIMEOUT_MS, [] as CurriculumPackRow[]).catch(() => [] as CurriculumPackRow[])
    return Promise.all([
      rows<HomeProfile>(db.from('profiles').select('username,role,created_at').eq('id', user.id).maybeSingle() as unknown as PromiseLike<Rows<HomeProfile>>, null as unknown as HomeProfile),
      // Lessons assigned by the teacher or the daily routine: today's plan, the next lesson and the level's progress.
      rows<HomeAssignment[]>(db.from('assignments')
        .select('id,pack_id,assigned_date,created_at,status,game_mode,assigned_by,packs(name,description,level),badges(name,icon_name)')
        .eq('user_id', user.id).order('assigned_date', { ascending: true }).order('created_at', { ascending: true }) as unknown as PromiseLike<Rows<HomeAssignment[]>>, []),
      // Streak: user_streaks, the same row the streak reminders use.
      rows<HomeStreak>(db.from('user_streaks').select('current_streak,longest_streak,last_activity_date,streak_frozen_until').eq('user_id', user.id).maybeSingle() as unknown as PromiseLike<Rows<HomeStreak>>, null as unknown as HomeStreak),
      // Review queue: phrases due now and phrases reviewed today (card_reviews).
      withTimeout(getReviewQueueSummaryForUser(db as unknown as Parameters<typeof getReviewQueueSummaryForUser>[0], user.id), QUERY_TIMEOUT_MS, EMPTY_REVIEW_STATS).catch(() => EMPTY_REVIEW_STATS),
      withTimeout(getProblemWordsCount(db, user.id), QUERY_TIMEOUT_MS, 0).catch(() => 0),
      withTimeout(getUserBlitzBest(db, user.id), QUERY_TIMEOUT_MS, null).catch(() => null),
      withTimeout(getLearnerCefrProfile(db, user.id, user.user_metadata), QUERY_TIMEOUT_MS, FALLBACK_CEFR).catch(() => FALLBACK_CEFR),
      curriculumRead,
      packsRead,
      // Study days: every game answer and every review in the last 13 weeks, the same source as Progresso's heatmap.
      withTimeout(loadStudyEvidence(db, user.id, evidenceSince).then(aggregateStudyDays), QUERY_TIMEOUT_MS, [] as StudyDay[]).catch(() => [] as StudyDay[]),
      // Phrases studied in the current level (the bamboo's green). It only needs the level and its lessons.
      withTimeout(Promise.all([curriculumRead, packsRead]).then(([curriculum, packs]) => curriculum === FALLBACK_CURRICULUM ? EMPTY_LEVEL_PHRASE_PROGRESS : loadLevelPhraseProgress(
        db as unknown as Parameters<typeof loadLevelPhraseProgress>[0],
        user.id,
        packs.filter(pack => normalizePackLevel(pack.level) === curriculum.currentLevel).map(pack => pack.id),
      )), QUERY_TIMEOUT_MS, EMPTY_LEVEL_PHRASE_PROGRESS).catch(() => EMPTY_LEVEL_PHRASE_PROGRESS),
    ])
  }
  // The numbers are read while the plan is checked, because on almost every visit the plan is already there.
  // When this visit is the one that creates it, they are read again, so the first visit never shows an empty plan.
  const [dailyPlan, firstRead] = await Promise.all([dailyPlanPromise, loadNumbers(supabase)])
  const [profileResult, assignmentsResult, streakResult, reviewStats, problemWordsCount, blitzBest, cefrProfile, curriculumState, curriculumPacks, studyDays, levelPhrases] =
    dailyPlan?.created ? await loadNumbers(await createClient({ fresh: true })) : firstRead

  const profile = profileResult.data
  const allAssignments = assignmentsResult.data || []
  const playable = allAssignments.filter(assignment => isPlayableAssignmentGameMode(assignment.game_mode))
  const assignments = playable.filter(assignment => isAssignmentInDailyPlan(assignment, today))
  const pendingAssignments = assignments.filter(assignment => !isAssignmentCompleted(assignment.status))
  const completedCount = assignments.length - pendingAssignments.length

  const streakRow = streakResult.data
  const yesterday = shiftAppDate(today, -1)
  const streakStatus = streakRow?.last_activity_date === today ? 'normal'
    : streakRow?.last_activity_date === yesterday && (streakRow.current_streak ?? 0) > 0 ? 'risk' : 'lost'
  const streak = streakStatus === 'lost' ? 0 : streakRow?.current_streak ?? 0
  const longestStreak = Math.max(streak, streakRow?.longest_streak ?? 0)

  const isRecentSignup = isRecentUser(user.created_at || profile?.created_at)
  const hasAssignedPack = allAssignments.some(assignment => Boolean(assignment.packs))
  const firstDayPlan = getFirstDayPlan({
    isRecentSignup,
    hasAssignedPack,
    introducedToday: reviewStats.introducedToday,
    dailyCardsReviewed: reviewStats.dailyCardsReviewed,
    totalReviews: reviewStats.totalReviews,
    pendingAssignments: pendingAssignments.length,
    completedAssignments: completedCount,
    practiceHref: pendingAssignments[0] ? `/play/${pendingAssignments[0].id}` : undefined,
  })

  // The character the learner chose, or the steady one the profile suggests until they do.
  const character = readLearnerProfile(user.user_metadata).character ?? suggestCharacter(user.id)
  const characterName = KIVORA_CHARACTERS.find(item => item.id === character)?.name ?? 'Kivora'
  const companion = (moment: HomeMoment) => (
    <HomeCompanion name={characterName} phrases={companionPhrases(appHour(), moment)}>
      <CharacterAvatar character={character} />
    </HomeCompanion>
  )

  // First day: one guided step at a time, as before. The summary has nothing to show yet.
  if (firstDayPlan.active) {
    return (
      <div className="gm" data-granola="courses">
        <PersonalLearningSync active={dailyPlan?.reason === 'personalizing'} />
        <FirstDayGuide plan={firstDayPlan} firstName={profile?.username ?? null} companion={companion('lesson')} />
      </div>
    )
  }

  // Today's plan: lessons on today's list plus the review work (reviewed today + still due).
  const reviewedToday = reviewStats.dailyCardsReviewed
  // Today's plan: the lessons ensureDailyPlanForUser dated today, plus the reviews. Older open lessons stay on the trail.
  const todaysAssignments = assignments.filter(assignment => assignment.assigned_date === today)
  const todaysDone = todaysAssignments.filter(assignment => isAssignmentCompleted(assignment.status)).length
  const dailyTotal = todaysAssignments.length + reviewedToday + reviewStats.totalDue
  const dailyDone = todaysDone + reviewedToday
  const dailyPercent = percent(dailyDone, dailyTotal)

  // Missions were created by hand in the admin, which no longer exists. Nothing is pending on them.
  const incompleteBlitzQuestCount = 0
  const blitzBestScore = blitzBest?.bestScore ?? 0
  const { action, kicker } = resolvePrimaryHomeAction({
    streakStatus,
    hasPendingReviews: reviewStats.totalDue > 0,
    reviewDue: reviewStats.totalDue,
    nextAssignment: pendingAssignments[0],
    showBlitzCta: dailyPercent === 100 || dailyTotal === 0 || streakStatus === 'risk' || incompleteBlitzQuestCount > 0,
    blitzBestScore,
    incompleteBlitzQuestCount,
  })

  // Level: lessons done in the current CEFR level of the curriculum, and the estimator's progress to the next one.
  const path = buildLearningPath({
    packs: curriculumPacks,
    progress: summarizePackProgress(allAssignments, isAssignmentCompleted),
    passedLevels: curriculumState.passed,
    currentLevel: curriculumState.currentLevel,
  })
  const pathPercent = percent(path.doneCount, path.totalCount)
  // O bambu usa exatamente o mesmo nível e as mesmas lições do topo da página. Se a leitura das provas
  // não respondeu a tempo, ele não aparece, para nunca mostrar um nível que não é o do membro.
  // O verde também sobe a cada frase estudada do nível, não só quando uma lição inteira fecha.
  const bamboo = curriculumState === FALLBACK_CURRICULUM ? null : getBambooProgress({
    currentLevel: path.currentLevel,
    passedLevels: curriculumState.passed,
    doneCount: path.doneCount,
    totalCount: path.totalCount,
    phrasesStudied: levelPhrases.studied,
    phrasesTotal: levelPhrases.total,
  })
  const cefrPercent = cefrProfile.assessing ? 0 : Math.max(0, Math.min(100, Math.round(cefrProfile.progressToNext ?? 0)))

  const activity = toActivityMap(studyDays)
  const behavior = buildBehavior(studyDays, today)
  const week = buildWeekBars(activity, today)
  const weekMax = Math.max(1, ...week.map(day => day.count))
  const heatmap = buildHeatmapModel(activity, HEATMAP_WEEKS_FULL, today)
  const firstName = displayName(profile?.username)

  const tiles = [
    { label: 'Dias seguidos', value: streak, note: longestStreak > streak ? `Recorde: ${longestStreak}` : streak > 0 ? 'Seu recorde' : 'Comece hoje', href: '/history' },
    { label: 'Para revisar', value: reviewStats.totalDue, note: reviewStats.totalDue > 0 ? 'Revisar agora' : 'Revisão em dia', href: '/review' },
    { label: 'Acerto em 30 dias', value: behavior.accuracy30 ?? '—', unit: behavior.accuracy30 !== null ? '%' : '', note: behavior.answers30 > 0 ? `${behavior.answers30.toLocaleString('pt-BR')} respostas` : 'Sem respostas ainda', href: '/history' },
    { label: 'Dias ativos', value: behavior.activeDays30, note: 'Nos últimos 30 dias', href: '/history' },
  ]

  const modes = [
    { href: '/review', cast: 'review', title: 'Revisar', meta: reviewStats.totalDue > 0 ? `${reviewStats.totalDue} ${reviewStats.totalDue === 1 ? 'frase esperando' : 'frases esperando'}` : 'Revisão em dia', icon: RotateCcw, badge: reviewStats.totalDue > 0 ? String(reviewStats.totalDue > 99 ? '99+' : reviewStats.totalDue) : undefined },
    { href: '/tutor', cast: 'talk', title: 'Conversar', meta: 'Voz ou texto com IA', icon: MessageCircle, badge: undefined },
    { href: '/blitz', cast: 'blitz', title: 'Jogar Blitz', meta: blitzBestScore > 0 ? `Recorde de ${blitzBestScore} pontos` : 'Um desafio rápido', icon: Zap, badge: undefined },
  ] as const
  const ActionIcon = action.icon
  const cast = practiceCast(character)
  const moment: HomeMoment = reviewStats.totalDue > 0 ? 'review' : streakStatus === 'risk' ? 'risk' : pendingAssignments[0] ? 'lesson' : 'done'

  return (
    <HomeMotion>
      <PersonalLearningSync active={dailyPlan?.reason === 'personalizing'} />
      <HomeRealtime />
      <Suspense fallback={null}><HomeNotice /></Suspense>

      <header className="kh-hero kh-hero--mate">
        <p className="gm-eyebrow">Início · Nível {path.currentLevel}</p>
        <h1 className="gm-display">{`${greetingFor(appHour())}${firstName ? ',' : '.'}`}{firstName ? <>{' '}<br /><em>{firstName}.</em></> : null}</h1>
        <p className="kh-summary" data-trend={behavior.trend}>{describeBehavior(behavior, streak)}</p>
        {companion(moment)}
      </header>

      <section className="gc-next kh-next" aria-labelledby="kh-next-title">
        <span className="gc-next-label">{kicker}</span>
        <h2 id="kh-next-title">{action.title}</h2>
        <p className="kh-next-desc">{action.description}</p>
        <div className="kh-day">
          <div className="kh-day-head"><span>Plano de hoje</span><strong>{dailyPercent}%</strong></div>
          <div className="kh-day-track" role="progressbar" aria-label="Plano de hoje concluído" aria-valuemin={0} aria-valuemax={100} aria-valuenow={dailyPercent}>
            <span style={{ transform: `scaleX(${dailyPercent / 100})` }} />
          </div>
          <p>{dailyTotal > 0 ? `${dailyDone} de ${dailyTotal} feitos entre lições e revisões de hoje.` : 'Nada agendado para hoje.'}</p>
        </div>
        <div className="gm-actions">
          <Link href={action.href} className="g-pill" data-testid="continue-learning">
            {action.label}<ArrowRight size={18} aria-hidden="true" />
          </Link>
          <Link href="/today" prefetch={false} className="gm-link">Situação do dia</Link>
        </div>
        <ActionIcon className="kh-next-mark" strokeWidth={1} aria-hidden="true" />
        <Sprout className="gc-next-leaf" strokeWidth={1} aria-hidden="true" />
      </section>

      {isRecentSignup && !hasAssignedPack ? <OnboardingChecklist variant="panel" showTertiary /> : null}

      <dl className="gm-stats kh-tiles" aria-label="Seus números">
        {tiles.map(tile => (
          <div key={tile.label} className="kh-tile">
            <dt>{tile.label}</dt>
            <dd>{tile.value}{tile.unit ? <small>{tile.unit}</small> : null}</dd>
            <dd className="kh-tile-note"><Link href={tile.href} prefetch={false}>{tile.note}</Link></dd>
          </div>
        ))}
      </dl>

      <div className="kh-grid">
        <section className="gc-card kh-week" data-kh-block aria-labelledby="kh-week-title">
          <div className="gm-section-head">
            <h2 id="kh-week-title">Sua semana</h2>
            <span className="gm-head-meta">{behavior.activeDays7} de 7 dias</span>
          </div>
          <ol className="kh-bars" aria-label={`Atividade dos últimos 7 dias: ${behavior.interactions7} interações`}>
            {week.map((day, index) => (
              <li key={day.date} data-today={day.isToday || undefined} data-empty={day.count === 0 || undefined} style={{ '--kh-i': index } as CSSProperties}>
                <span className="kh-bar-count">{day.count}</span>
                <span className="kh-bar" title={`${day.count} ${day.count === 1 ? 'interação' : 'interações'} em ${formatHeatmapDisplayDate(day.date)}`}>
                  <span style={{ transform: `scaleY(${day.count > 0 ? Math.max(0.08, day.count / weekMax) : 0.04})` }} />
                </span>
                <span className="kh-bar-day">{day.isToday ? 'Hoje' : day.label}</span>
              </li>
            ))}
          </ol>
          <p className="gm-note">
            {behavior.interactions7.toLocaleString('pt-BR')} {behavior.interactions7 === 1 ? 'interação' : 'interações'} nos últimos 7 dias
            {behavior.interactionsPrev7 > 0 ? `, contra ${behavior.interactionsPrev7.toLocaleString('pt-BR')} na semana anterior.` : '.'}
          </p>
        </section>

        <section id="trilha" className="gc-card kh-progress scroll-mt-4" data-kh-block aria-labelledby="kh-progress-title">
          <div className="gm-section-head">
            <h2 id="kh-progress-title">Seu progresso</h2>
            <span className="gm-head-meta">Nível {path.currentLevel}</span>
          </div>
          <div className="kh-meter-row">
            <div className="kh-meter-head"><span>Trilha {path.currentLevel}</span><strong>{path.doneCount} de {path.totalCount} lições</strong></div>
            <div className="gm-meter" role="progressbar" aria-label={`Lições concluídas no nível ${path.currentLevel}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pathPercent}>
              <span style={{ transform: `scaleX(${pathPercent / 100})` }} />
            </div>
          </div>
          <div className="kh-meter-row">
            <div className="kh-meter-head">
              <span>{cefrProfile.level ? `Nível estimado ${cefrProfile.level}` : 'Nível estimado'}</span>
              <strong>{cefrProfile.assessing ? 'Em observação' : cefrProfile.nextLevel ? `${cefrPercent}% rumo ao ${cefrProfile.nextLevel}` : 'Nível máximo'}</strong>
            </div>
            <div className="gm-meter" role="progressbar" aria-label="Progresso rumo ao próximo nível estimado" aria-valuemin={0} aria-valuemax={100} aria-valuenow={cefrPercent}>
              <span style={{ transform: `scaleX(${cefrPercent / 100})` }} />
            </div>
          </div>
          <div className="gm-inline-links">
            <Link href="/courses" prefetch={false} className="gm-link">{pendingAssignments.length > 0 ? 'Continuar a trilha' : 'Ver trilha'}</Link>
            {problemWordsCount > 0 ? <Link href="/problem-words" prefetch={false} className="gm-link">{problemWordsCount} {problemWordsCount === 1 ? 'termo difícil' : 'termos difíceis'}</Link> : null}
          </div>
        </section>
      </div>

      <details className="kh-fold" data-kh-block>
        <summary>
          <span className="kh-fold-icon" aria-hidden="true"><CalendarDays size={19} strokeWidth={1.6} /></span>
          <span className="kh-fold-text"><strong>Calendário de estudo</strong><small>{heatmap.stats.activeDays} dias ativos nas últimas {HEATMAP_WEEKS_FULL} semanas</small></span>
          <ChevronDown className="kh-fold-chevron" size={18} aria-hidden="true" />
        </summary>
        <div className="kh-fold-body">
          <div className="kh-heat-scroll">
            <div className="kh-heat" role="img" aria-label={`Calendário de atividade: ${heatmap.stats.activeDays} dias ativos e ${heatmap.stats.totalInteractions} interações nas últimas ${HEATMAP_WEEKS_FULL} semanas.`} style={{ '--kh-weeks': HEATMAP_WEEKS_FULL } as CSSProperties}>
              <span aria-hidden="true" />
              {heatmap.monthLabels.map((label, index) => <span key={`m-${index}`} className="kh-heat-month" aria-hidden="true">{label}</span>)}
              {Array.from({ length: 7 }, (_, weekday) => [
                <span key={`d-${weekday}`} className="kh-heat-day" aria-hidden="true">{weekday % 2 === 0 ? HEATMAP_WEEKDAY_ROW_LABELS[weekday] : ''}</span>,
                ...heatmap.grid.map((column, weekIndex) => {
                  const cell = column[weekday]
                  return (
                    <span
                      key={`c-${weekday}-${weekIndex}`}
                      className="kh-cell"
                      data-level={cell.isFuture ? undefined : heatLevel(cell.count)}
                      data-future={cell.isFuture || undefined}
                      title={cell.date ? `${cell.count} ${cell.count === 1 ? 'interação' : 'interações'} em ${formatHeatmapDisplayDate(cell.date)}` : undefined}
                      style={{ '--kh-c': weekIndex } as CSSProperties}
                    />
                  )
                }),
              ])}
            </div>
          </div>
          <div className="kh-heat-foot">
            <span>{heatmap.stats.bestCount > 0 ? `Melhor dia: ${formatHeatmapDisplayDate(heatmap.stats.bestDate)}, com ${heatmap.stats.bestCount} interações.` : 'Seu melhor dia aparece aqui.'}</span>
            <span className="kh-legend" aria-hidden="true">Menos {[0, 1, 2, 3, 4].map(level => <i key={level} data-level={level} />)} Mais</span>
          </div>
          <div className="gm-inline-links">
            <Link href="/history" prefetch={false} className="gm-link">Ver progresso completo</Link>
          </div>
        </div>
      </details>

      <section aria-labelledby="kh-modes-title" data-kh-block>
        <div className="gm-section-head"><h2 id="kh-modes-title">Mude o ritmo</h2><Link href="/explore" prefetch={false} className="gm-link">Explorar</Link></div>
        <nav className="gc-modes kh-modes" aria-label="Outros jeitos de praticar">
          {modes.map((mode, index) => (
            <Link key={mode.href} href={mode.href} prefetch={false} className="gc-mode" data-badge={mode.badge}>
              <span className="gc-mode-icon" aria-hidden="true"><mode.icon size={19} strokeWidth={1.7} /></span>
              <strong>{mode.title}</strong>
              <small>{mode.meta}</small>
              <CharacterLife className="kh-mode-mate" entrance="signature" entranceDelay={0.7 + index * 0.9} onReach="signature"><CharacterFigure character={cast[mode.cast]} /></CharacterLife>
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          ))}
        </nav>
      </section>

      {bamboo ? (
        <section className="gc-card kh-bamboo" data-kh-block aria-labelledby="kh-bamboo-title">
          <div className="kh-bamboo-text">
            <div className="gm-section-head">
              <h2 id="kh-bamboo-title">Seu bambu</h2>
              <span className="gm-head-meta">{bamboo.complete ? 'Topo' : `Nível ${bamboo.currentLevel}`}</span>
            </div>
            <p className="gm-note">Cada nível que você conclui pinta o bambu de verde. O Bambu já subiu para te esperar: toque para balançar.</p>
          </div>
          <BambooPlay><BambooLevels progress={bamboo} /></BambooPlay>
        </section>
      ) : null}
    </HomeMotion>
  )
}
