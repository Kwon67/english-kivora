import './home.css'
import HomeMotion from '@/features/home/components/HomeMotion'
import Link from 'next/link'
import { Suspense, type CSSProperties } from 'react'
import { redirect } from 'next/navigation'
import { ArrowRight, ArrowUpRight, BookOpen, ChevronDown, MessageCircle, RotateCcw, Zap } from 'lucide-react'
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
import { aheadToday, describeAhead, isContinuousOpen } from '@/features/continuous/lib/ahead'
import { lessonLimit } from '@/features/continuous/lib/limit'
import { resolveExamInvite } from '@/features/continuous/lib/examInvite'
import { isPlayableAssignmentGameMode } from '@/features/review/lib/reviewSchedules'
import { isAssignmentInDailyPlan } from '@/features/study/lib/routineAssignments'
import { buildLearningPath, summarizePackProgress, type CurriculumPackRow } from '@/features/study/lib/learningPath'
import { getCurriculumState, type CurriculumState } from '@/features/curriculum/lib/curriculumState'
import { loadStudyEvidence } from '@/features/study/lib/studyEvidence'
import { aggregateStudyDays, type StudyDay } from '@/features/study/lib/studyQuality'
import { buildHeatmapModel, formatHeatmapDisplayDate, HEATMAP_WEEKDAY_ROW_LABELS, HEATMAP_WEEKS_FULL } from '@/features/review/lib/activityHeatmap'
import { firstDayInputFrom, firstPracticeHref, getFirstDayPlan } from '@/features/onboarding/lib/firstDayPlan'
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
  dayTimeFor,
  describePace,
  describeWeek,
  greetingFor,
  heatLevel,
  toActivityMap,
} from '@/features/home/lib/homeSummary'
import { createClient } from '@/lib/supabase/server'
import { APP_TIME_ZONE, getAppDateString, getAppDayStartUtcIso, shiftAppDate } from '@/lib/timezone'
import { withTimeout } from '@/lib/withTimeout'
import { logger } from '@/lib/logger'
import NextStep from '@/components/ui/NextStep'
import DayScene from '@/features/home/components/DayScene'
import WeekGrove, { TenLeaves } from '@/features/home/components/WeekGrove'
import { buildDayPath, describeDay, lessonName } from '@/features/home/lib/dayPath'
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
  introducedBefore: 0,
  recalledToday: 0,
  learningToday: 0,
  nextDueAt: null,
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
 * Início: the first screen of the signed-in app. The greeting stands over the day's hill (DayScene): the path shows what is
 * done and what is left, and the ground carries the one thing to do now. Below, straight on the paper, the week as bamboo
 * shoots with the streak, right answers as ten leaves, and the 12-week calendar folded until asked for. The level is the
 * bamboo at the end. Every number is the student's own; the comment beside each query says where it comes from.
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
        .eq('user_id', user.id).order('assigned_date', { ascending: true }).order('created_at', { ascending: true }).order('id') as unknown as PromiseLike<Rows<HomeAssignment[]>>, []),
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

  const streakRow = streakResult.data
  const yesterday = shiftAppDate(today, -1)
  const streakStatus = streakRow?.last_activity_date === today ? 'normal'
    : streakRow?.last_activity_date === yesterday && (streakRow.current_streak ?? 0) > 0 ? 'risk' : 'lost'
  const streak = streakStatus === 'lost' ? 0 : streakRow?.current_streak ?? 0
  const longestStreak = Math.max(streak, streakRow?.longest_streak ?? 0)

  const isRecentSignup = isRecentUser(user.created_at || profile?.created_at)
  const hasAssignedPack = allAssignments.some(assignment => Boolean(assignment.packs))
  const firstDayPlan = getFirstDayPlan(firstDayInputFrom({
    progress: reviewStats,
    progressUnavailable: reviewStats === EMPTY_REVIEW_STATS,
    assignments: playable,
    hasAssignedPack,
    today,
    practiceHref: firstPracticeHref(pendingAssignments, playable),
  }))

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
        <FirstDayGuide plan={firstDayPlan} firstName={profile?.username ?? null} time={dayTimeFor(appHour())} companion={companion('lesson')} />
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
  // Level: lessons done in the current CEFR level of the curriculum, and the estimator's progress to the next one.
  const path = buildLearningPath({
    packs: curriculumPacks,
    progress: summarizePackProgress(allAssignments, isAssignmentCompleted),
    passedLevels: curriculumState.passed,
    currentLevel: curriculumState.currentLevel,
  })
  // As lições de hoje acabaram: o próximo passo é praticar mais, não esperar o dia seguinte.
  const continuous = isContinuousOpen(playable, today)
  const { action, kicker } = resolvePrimaryHomeAction({
    streakStatus,
    continuous,
    roomForNew: lessonLimit(reviewStats.dueTomorrow + reviewStats.totalBacklogDue, aheadToday(allAssignments, today).length).closed === null,
    lessonDoneToday: todaysDone > 0,
    exam: curriculumState === FALLBACK_CURRICULUM ? null : resolveExamInvite({
      level: path.currentLevel, passed: curriculumState.passed.has(path.currentLevel),
      lessonsDone: path.doneCount, lessonsTotal: path.totalCount, days: studyDays, lastFailedAt: curriculumState.lastFailedAt,
    }),
    hasPendingReviews: reviewStats.totalDue > 0,
    reviewDue: reviewStats.totalDue,
    reviewNew: reviewStats.newCards,
    nextAssignment: pendingAssignments[0],
    showBlitzCta: dailyPercent === 100 || dailyTotal === 0 || streakStatus === 'risk' || incompleteBlitzQuestCount > 0,
    blitzBestScore,
    incompleteBlitzQuestCount,
  })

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
  const heatmap = buildHeatmapModel(activity, HEATMAP_WEEKS_FULL, today)
  const firstName = displayName(profile?.username)

  const lessonNow = action.href === '/review' ? pendingAssignments[0] : undefined
  const modes = [
    // Com a Revisão já no botão de cima, este lugar leva direto pra lição de hoje.
    lessonNow ? { href: `/play/${lessonNow.id}`, cast: 'review' as const, title: 'Lição de hoje', meta: lessonName(lessonNow.packs?.name), icon: BookOpen, badge: undefined } :
    { href: '/review', cast: 'review' as const, title: 'Revisar', meta: reviewStats.totalDue > 0 ? `${reviewStats.totalDue} ${reviewStats.totalDue === 1 ? 'frase esperando' : 'frases esperando'}` : 'Revisão em dia', icon: RotateCcw, badge: reviewStats.totalDue > 0 ? String(reviewStats.totalDue > 99 ? '99+' : reviewStats.totalDue) : undefined },
    { href: '/tutor', cast: 'talk', title: 'Conversar', meta: 'Voz ou texto com IA', icon: MessageCircle, badge: undefined },
    { href: '/blitz', cast: 'blitz', title: 'Jogar Blitz', meta: blitzBestScore > 0 ? `Recorde de ${blitzBestScore} pontos` : 'Um desafio rápido', icon: Zap, badge: undefined },
  ] as const
  // Today's walk: what was done, what the button opens and what is left. An older lesson only joins when it is the next one.
  const next = pendingAssignments[0]
  const walk = next && !todaysAssignments.includes(next) ? [next, ...todaysAssignments] : todaysAssignments
  const dayPath = buildDayPath({ reviewed: reviewedToday, due: reviewStats.totalDue, fresh: reviewStats.newCards, lessons: walk, actionHref: action.href })
  const dayLine = describeDay({
    reviewed: reviewedToday, due: reviewStats.totalDue, lessonsDone: todaysDone,
    lessonsLeft: walk.length - todaysDone, streak, streakStatus,
  })
  const aheadLine = describeAhead(allAssignments, today)
  const weekLine = describeWeek(behavior, streak, longestStreak)
  const paceLine = describePace(behavior)
  const inTen = behavior.accuracy30 !== null && behavior.answers30 >= 10 ? Math.round(behavior.accuracy30 / 10) : null
  const cast = practiceCast(character)
  const moment: HomeMoment = reviewStats.totalDue > 0 ? 'review' : streakStatus === 'risk' ? 'risk' : pendingAssignments[0] ? 'lesson' : 'done'

  return (
    <HomeMotion>
      <PersonalLearningSync active={dailyPlan?.reason === 'personalizing'} />
      <HomeRealtime />
      <Suspense fallback={null}><HomeNotice /></Suspense>

      <header id="trilha" className="kh-hero kh-hero--mate">
        <p className="gm-eyebrow">Início · Nível {path.currentLevel}</p>
        <h1 className="gm-display">{`${greetingFor(appHour())}${firstName ? ',' : '.'}`}{firstName ? <>{' '}<br /><em>{firstName}.</em></> : null}</h1>
        <p className="kh-summary">{dayLine}</p>
        {aheadLine ? <p className="kh-summary kh-ahead">{aheadLine}</p> : null}
        {companion(moment)}
      </header>

      <DayScene path={dayPath} time={dayTimeFor(appHour())} label={dailyTotal > 0 ? `Seu dia: ${dailyDone} de ${dailyTotal} feitos` : 'Seu dia'}>
        <NextStep id="kh-next-title" tag={kicker} title={action.title} mark={action.mark} copy={action.description}>
          <Link href={action.href} className="g-pill" data-testid="continue-learning">
            {action.label}<ArrowRight size={18} aria-hidden="true" />
          </Link>
          {action.href.startsWith('/exam') ? <Link href="/continuar" prefetch={false} className="gm-link">Continuar praticando</Link>
            : action.href === '/continuar' && reviewStats.totalDue > 0 ? <Link href="/review" prefetch={false} className="gm-link">Só revisar</Link>
              : <Link href="/today" prefetch={false} className="gm-link">Praticar uma situação real</Link>}
        </NextStep>
      </DayScene>

      {isRecentSignup && !hasAssignedPack ? <OnboardingChecklist variant="panel" showTertiary /> : null}

      {/* Praticar vem antes dos números: quem abriu pra estudar acha o que fazer sem passar pelas estatísticas. */}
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
        <div className="gm-inline-links">
          {problemWordsCount > 0 ? <Link href="/problem-words" prefetch={false} className="gm-link">{problemWordsCount} {problemWordsCount === 1 ? 'frase difícil' : 'frases difíceis'}</Link> : null}
          <Link href="/dictionary" prefetch={false} className="gm-link">Dicionário</Link>
        </div>
      </section>

      <section className="kh-week" data-kh-block aria-labelledby="kh-week-title">
        <h2 id="kh-week-title" className="k-title">{weekLine.title.slice(0, -weekLine.mark.length)}<em>{weekLine.mark}</em></h2>
        <p className="k-line">{weekLine.note}</p>
        <WeekGrove week={week} total={behavior.interactions7} />
        <p className="k-line k-line--foot">{paceLine ? <>{paceLine} </> : null}<Link href="/history" prefetch={false}>Ver meu progresso</Link></p>
      </section>

      <div className="kh-facts" data-kh-block>
        {inTen !== null ? (
          <section className="kh-ten" aria-labelledby="kh-ten-title">
            <h2 id="kh-ten-title" className="k-title k-title--sm">Você acerta <em>{inTen} em cada 10.</em></h2>
            <TenLeaves filled={inTen} />
            <p className="k-line">Nas suas {behavior.answers30.toLocaleString('pt-BR')} respostas dos últimos 30 dias.</p>
          </section>
        ) : null}

        <details className="kh-fold">
          <summary>
            <span className="kh-fold-text"><strong>Calendário de estudo</strong><small>{behavior.activeDays30 >= 30 ? 'Você estudou em todos os últimos 30 dias' : behavior.activeDays30 > 0 ? `Você estudou em ${behavior.activeDays30} ${behavior.activeDays30 === 1 ? 'dia' : 'dias'} dos últimos 30` : 'Seus dias de estudo aparecem aqui'}</small></span>
            <ChevronDown className="kh-fold-chevron" size={18} aria-hidden="true" />
          </summary>
          <div className="kh-fold-body">
            <div className="kh-heat-scroll">
              <div className="kh-heat" role="img" aria-label={`Calendário de atividade: ${heatmap.stats.activeDays} dias ativos e ${heatmap.stats.totalInteractions} respostas nas últimas ${HEATMAP_WEEKS_FULL} semanas.`} style={{ '--kh-weeks': HEATMAP_WEEKS_FULL } as CSSProperties}>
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
                        title={cell.date ? `${cell.count} ${cell.count === 1 ? 'resposta' : 'respostas'} em ${formatHeatmapDisplayDate(cell.date)}` : undefined}
                        style={{ '--kh-c': weekIndex } as CSSProperties}
                      />
                    )
                  }),
                ])}
              </div>
            </div>
            <div className="kh-heat-foot">
              <span>{heatmap.stats.bestCount > 0 ? `Melhor dia: ${formatHeatmapDisplayDate(heatmap.stats.bestDate)}, com ${heatmap.stats.bestCount} respostas.` : 'Seu melhor dia aparece aqui.'}</span>
              <span className="kh-legend" aria-hidden="true">Menos {[0, 1, 2, 3, 4].map(level => <i key={level} data-level={level} />)} Mais</span>
            </div>
            <div className="gm-inline-links">
              <Link href="/history" prefetch={false} className="gm-link">Ver progresso completo</Link>
            </div>
          </div>
        </details>
      </div>

      <section className={bamboo ? 'kh-bamboo' : 'kh-level'} data-kh-block aria-labelledby="kh-bamboo-title">
        <div className="kh-bamboo-text">
          <h2 id="kh-bamboo-title" className="k-title">Seu bambu está no <em>{path.currentLevel}.</em></h2>
          <p className="k-line">
            {path.totalCount > 0 ? `${path.doneCount} de ${path.totalCount} lições feitas. ` : ''}
            {cefrProfile.assessing || !cefrProfile.level ? 'Cada frase que você estuda faz ele crescer.'
              : cefrProfile.nextLevel ? `Pelas suas respostas, seu nível é ${cefrProfile.level}${cefrPercent > 0 ? `, com ${cefrPercent}% do caminho até o ${cefrProfile.nextLevel}` : ` e o próximo é o ${cefrProfile.nextLevel}`}.` : `Pelas suas respostas, seu nível é ${cefrProfile.level}, o mais alto.`}
          </p>
          <div className="gm-inline-links">
            <Link href="/courses" prefetch={false} className="gm-link">{pendingAssignments.length > 0 ? 'Continuar a trilha' : 'Ver trilha'}</Link>
          </div>
        </div>
        {bamboo ? <BambooPlay><BambooLevels progress={bamboo} /></BambooPlay> : null}
      </section>
    </HomeMotion>
  )
}
