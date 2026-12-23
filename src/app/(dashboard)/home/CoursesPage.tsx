import PracticePathEntry from '@/features/curriculum/components/PracticePathEntry'
import WorkspaceSections from '@/components/ui/WorkspaceSections'
import Link from 'next/link'
import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import {
  ArrowRight,
  BookOpen,
  ArrowUpRight,
  Zap,
} from 'lucide-react'
import { getLearnerCefrProfile } from '@/features/cefr/lib/learnerLevel'
import { getUserBlitzBest } from '@/features/blitz/lib/weeklyBlitzLeaderboard'
import { materializeScheduledReviewReleasesForUser } from '@/app/actions'
import { ensureDailyPlanForUser } from '@/features/study/lib/ensureDailyPlan'
import { PersonalLearningSync } from '@/features/learning/components/PersonalLearningSync'
import {
  isAssignmentCompleted,
} from '@/features/game/lib/assignmentStatus'
import { getProblemWordsCount } from '@/features/review/lib/problemWordsSummary'
import { getReviewQueueSummaryForUser } from '@/features/review/lib/reviewQueue'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'
import { aheadToday, describeAhead, isContinuousOpen } from '@/features/continuous/lib/ahead'
import { lessonLimit } from '@/features/continuous/lib/limit'
import { isPlayableAssignmentGameMode } from '@/features/review/lib/reviewSchedules'
import { isAssignmentInDailyPlan } from '@/features/study/lib/routineAssignments'
import { createClient } from '@/lib/supabase/server'
import { getAppDateString, getAppTimeString, shiftAppDate } from '@/lib/timezone'
import { withTimeout } from '@/lib/withTimeout'
import { logger } from '@/lib/logger'
import {
  DEFAULT_DAILY_NEW_CARDS_LIMIT,
  DEFAULT_REVIEW_SESSION_CARD_LIMIT,
  type ReviewQueueSummary,
} from '@/features/review/lib/reviewQueue'
import {
  getBlitzHeroLabel,
  resolvePrimaryHomeAction,
  type HomeAssignment,
  type HomeStreak,
} from '@/features/home/lib/primaryAction'
import DashboardOverview from './DashboardOverview'
import HomeRealtime from './HomeRealtime'
import HomeAnalytics from './HomeAnalytics'
import HomeNotice from './HomeNotice'
import NavWayfindingHint from '@/components/navigation/NavWayfindingHint'
import PacksHubCard from './PacksHubCard'
import LearningPath from '@/features/study/components/LearningPath'
import TrailMap from '@/features/study/components/TrailMap'
import { trailStops } from '@/features/study/lib/trailStops'
import Display from '@/components/ui/Display'
import {
  buildLearningPath,
  summarizePackProgress,
  type CurriculumPackRow,
} from '@/features/study/lib/learningPath'
import { getCurriculumState, type CurriculumState } from '@/features/curriculum/lib/curriculumState'
import OnboardingChecklist from '@/components/onboarding/OnboardingChecklist'
import FirstDayGuide from './FirstDayGuide'
import { firstDayInputFrom, firstPracticeHref, getFirstDayPlan } from '@/features/onboarding/lib/firstDayPlan'
import OnboardingWelcomeBanner from '@/components/onboarding/OnboardingWelcomeBanner'
import { getUserOnboardingStatus, isRecentUser } from '@/features/onboarding/lib/onboardingStatus'
import type { OnboardingDailyGoalMinutes } from '@/features/onboarding/lib/onboardingInterests'
import {
  getLearningProfilePlan,
  type LearningProfileInput,
} from '@/features/learning-profile/lib/learningProfile'
import {
  getLearningPlanMemory,
  recordLearningPlanSnapshot,
} from '@/features/learning-profile/lib/learningPlanHistory'
import { dayTimeFor } from '@/features/home/lib/homeSummary'
import { buildDayPath, describeDay } from '@/features/home/lib/dayPath'
import TodaysStudyButton from '@/features/learning-profile/components/TodaysStudyButton'

/* Narrower and shorter than the old p-6/w-280 tile: these are glanceable stats, so on mobile two
   should peek into view at once rather than each one filling the viewport. */
export const dynamic = 'force-dynamic'
export const revalidate = 0
export const maxDuration = 180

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

function LearningPathEmpty() {
  return (
    <div className="gm-empty">
      <h3 className="gm-h2">Sua trilha começa na <em>primeira lição.</em></h3>
      <p className="gm-note">Cada lição que você fizer entra neste caminho, organizada pelo seu nível. Assim você sempre sabe onde parou e pode voltar a qualquer uma.</p>
    </div>
  )
}

function OnboardingHome() {
  return (
    <div className="gm" data-granola="courses">
      <header>
        <p className="gm-eyebrow">Início</p>
        <Display>Bem-vindo ao <em>Kivora.</em></Display>
        <p className="gm-sub">Veja por onde começar sua jornada no inglês.</p>
      </header>
      <NavWayfindingHint />
      <OnboardingChecklist variant="panel" showTertiary />
    </div>
  )
}

function calculateStreak(assignments: HomeAssignment[], today: string) {
  const completedDays = new Set(
    assignments.filter((row) => isAssignmentCompleted(row.status)).map((row) => row.assigned_date)
  )
  let streak = 0

  for (let i = 0; i < 30; i++) {
    const dateStr = shiftAppDate(today, -i)
    if (completedDays.has(dateStr)) {
      streak++
      continue
    }
    if (i > 0) break
  }

  return { streak, completedDays }
}

async function getReviewStats(userId: string, supabase: Awaited<ReturnType<typeof createClient>>) {
  return getReviewQueueSummaryForUser(
    supabase as unknown as Parameters<typeof getReviewQueueSummaryForUser>[0],
    userId
  )
}

async function fetchHomeDashboardData(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string
) {
  return Promise.all([
    supabase.from('profiles').select('username,role,created_at').eq('id', userId).single(),
    supabase
      .from('assignments')
      .select('id,pack_id,assigned_date,created_at,status,game_mode,assigned_by,reward_badge_id,packs(name,description,level),badges(name,icon_name)')
      .eq('user_id', userId)
      .order('assigned_date', { ascending: true })
      .order('created_at', { ascending: true })
      .order('id'),
    supabase
      .from('user_streaks')
      .select('current_streak,longest_streak,last_activity_date,streak_frozen_until')
      .eq('user_id', userId)
      .maybeSingle(),
  ])
}

type HomeDashboardData = Awaited<ReturnType<typeof fetchHomeDashboardData>>

const FALLBACK_CURRICULUM_STATE: CurriculumState = {
  currentLevel: 'A1',
  passed: new Map(),
  lastFailedAt: null,
}

const HOME_DASHBOARD_FALLBACK = [
  { data: null, error: null },
  { data: [], error: null },
  { data: [], error: null },
  { data: null, error: null },
] as unknown as HomeDashboardData

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  // Reading searchParams makes `/home?sessionComplete=true` a distinct RSC request.
  // Without this, Next reuses the `/home` payload from before the lesson, so the
  // current path node never moves after the student finishes a pack.
  await searchParams

  const supabase = await createClient()

  const {
    data: { user },
  } = await withTimeout(
    supabase.auth.getUser(),
    QUERY_TIMEOUT_MS,
    { data: { user: null }, error: null } as unknown as Awaited<ReturnType<typeof supabase.auth.getUser>>
  )
  if (!user) redirect('/login')

  void materializeScheduledReviewReleasesForUser(user.id).catch((error) => {
    logger.error('Failed to materialize scheduled review releases', { userId: user.id, error })
  })

  /**
   * Confere o plano do dia ao mesmo tempo em que lê o painel. Quase sempre ele já existe, e esperar um
   * para começar o outro só somava tempo de tela parada. Se foi esta visita que criou o plano, o painel
   * é lido de novo logo abaixo, para o aluno nunca cair numa home vazia esperando o cron.
   */
  const dailyPlanPromise = withTimeout(
    ensureDailyPlanForUser(user.id, user.user_metadata).catch((error) => {
      logger.error('Failed to ensure daily plan', { userId: user.id, error })
      return null
    }),
    QUERY_TIMEOUT_MS,
    null
  )

  // Both batches are independent of each other, so they run as a single round trip
  // instead of two sequential awaits.
  const loadDashboard = (db: typeof supabase) => Promise.all([
    withTimeout(fetchHomeDashboardData(db, user.id), QUERY_TIMEOUT_MS, HOME_DASHBOARD_FALLBACK),
    Promise.all([
      withTimeout(getReviewStats(user.id, db), QUERY_TIMEOUT_MS, EMPTY_REVIEW_STATS).catch(
        () => EMPTY_REVIEW_STATS
      ),
      withTimeout(getProblemWordsCount(db, user.id), QUERY_TIMEOUT_MS, 0).catch(() => 0),
      withTimeout(getUserBlitzBest(db, user.id), QUERY_TIMEOUT_MS, null).catch(() => null),
      withTimeout(getLearnerCefrProfile(db, user.id, user.user_metadata), QUERY_TIMEOUT_MS, {
        level: null,
        levelName: 'Em avaliação',
        confidence: 0,
        totalInteractions: 0,
        assessing: true,
        nextLevel: 'A1' as const,
        progressToNext: 0,
        source: 'auto' as const,
      }).catch(() => ({
        level: null,
        levelName: 'Em avaliação',
        confidence: 0,
        totalInteractions: 0,
        assessing: true,
        nextLevel: 'A1' as const,
        progressToNext: 0,
        source: 'auto' as const,
      })),
      withTimeout(getUserOnboardingStatus(db, user.id), QUERY_TIMEOUT_MS, {
        completed: false,
        row: null,
      }).catch(() => ({ completed: false, row: null })),
    ]),
    // Currículo: aprovações nas provas de nível + packs públicos na ordem pedagógica. A lista de
    // packs é o catálogo inteiro (~170 linhas, só metadados); o corte por nível acontece na trilha.
    Promise.all([
      withTimeout(getCurriculumState(user.id), QUERY_TIMEOUT_MS, FALLBACK_CURRICULUM_STATE).catch(
        () => FALLBACK_CURRICULUM_STATE
      ),
      withTimeout(
        Promise.resolve(
          db
            .from('packs')
            .select('id,name,description,level,category,curriculum_position,created_at')
            .eq('is_public', true)
        ).then(({ data }) => (data || []) as CurriculumPackRow[]),
        QUERY_TIMEOUT_MS,
        [] as CurriculumPackRow[]
      ).catch(() => [] as CurriculumPackRow[]),
    ]),
  ])
  const learningPlanMemoryPromise = withTimeout(
    getLearningPlanMemory(supabase, user.id),
    QUERY_TIMEOUT_MS,
    { recentPlans: [], recentOpenedResourceIds: [] }
  ).catch(() => ({ recentPlans: [], recentOpenedResourceIds: [] }))
  const [dailyPlan, firstRead] = await Promise.all([dailyPlanPromise, loadDashboard(supabase)])
  const [dashboardData, reviewQueryResults, curriculumResults] =
    dailyPlan?.created ? await loadDashboard(await createClient({ fresh: true })) : firstRead
  const [curriculumState, curriculumPacks] = curriculumResults
  const [profileResult, assignmentsResult, streakResult] = dashboardData
  const [reviewStats, problemWordsCount, blitzBest, cefrProfile, onboardingStatus] =
    reviewQueryResults

  const profile = profileResult.data
  const today = getAppDateString()
  const allAssignments = (assignmentsResult.data as HomeAssignment[] | null) || []
  const allPlayableAssignments = allAssignments.filter((assignment) =>
    isPlayableAssignmentGameMode(assignment.game_mode)
  )
  const assignments = allPlayableAssignments.filter((assignment) => isAssignmentInDailyPlan(assignment, today))
  const assignmentStreak = calculateStreak(allPlayableAssignments, today).streak
  const streakRow = streakResult.data as HomeStreak | null
  const yesterday = shiftAppDate(today, -1)
  const streakStatus =
    streakRow?.last_activity_date === today
      ? 'normal'
      : streakRow?.last_activity_date === yesterday && (streakRow.current_streak ?? 0) > 0
        ? 'risk'
        : 'lost'
  const streak = streakStatus === 'lost' ? 0 : streakRow?.current_streak ?? 0
  const longestStreak = streakRow?.longest_streak ?? Math.max(streak, assignmentStreak)
  const isRecentSignup = isRecentUser(user.created_at || profile?.created_at)
  const hasAssignedPack = allAssignments.some((assignment) => Boolean(assignment.packs))
  const hasCompletedReviewSession = reviewStats.totalReviews > 0
  const isNewUser = !hasAssignedPack && !hasCompletedReviewSession

  if (isNewUser && isRecentSignup) {
    return <><PersonalLearningSync active={dailyPlan?.reason === 'personalizing'} /><OnboardingHome /></>
  }

  const totalAssignments = assignments.length
  const pendingAssignments = assignments.filter((assignment) => !isAssignmentCompleted(assignment.status))

  // Quem termina o onboarding sai com um pack, então cai fora do portão acima e recebia o
  // dashboard inteiro de uma vez. No primeiro dia isso é escolha demais: o guia abaixo mostra uma
  // ação por vez e some sozinho quando os três passos terminam.
  const firstDayPlan = getFirstDayPlan(firstDayInputFrom({
    progress: reviewStats,
    progressUnavailable: reviewStats === EMPTY_REVIEW_STATS,
    assignments: allPlayableAssignments,
    hasAssignedPack,
    today,
    // O guia do primeiro dia substitui a Home inteira, então a trilha não está na tela:
    // o passo de prática aponta direto para a lição pendente.
    practiceHref: firstPracticeHref(pendingAssignments, allPlayableAssignments),
  }))

  if (firstDayPlan.active) {
    return (
      <div className="gm" data-granola="courses">
        <PersonalLearningSync active={dailyPlan?.reason === 'personalizing'} />
        <FirstDayGuide plan={firstDayPlan} firstName={profile?.username ?? null} time={dayTimeFor(Number(getAppTimeString().slice(0, 2)))} />
        <NavWayfindingHint />
      </div>
    )
  }
  const pendingCount = pendingAssignments.length
  const learningPath = buildLearningPath({
    packs: curriculumPacks,
    progress: summarizePackProgress(allAssignments, isAssignmentCompleted),
    passedLevels: curriculumState.passed,
    currentLevel: curriculumState.currentLevel,
  })
  const trail = trailStops(learningPath)
  const completedCount = totalAssignments - pendingCount
  const completedReviewsToday = reviewStats.dailyCardsReviewed
  const totalReviewWork = completedReviewsToday + reviewStats.totalDue
  const totalDailyWork = totalAssignments + totalReviewWork
  const completedDailyWork = completedCount + completedReviewsToday
  const isDailyPlanEmpty = totalDailyWork === 0
  const completionRate =
    totalDailyWork > 0 ? Math.round((completedDailyWork / totalDailyWork) * 100) : 0
  const hasPendingReviews = reviewStats.totalDue > 0
  const nextAssignment = pendingAssignments[0]
  // Missions were created by hand in the admin, which no longer exists. Nothing is pending on them.
  const incompleteBlitzQuestCount = 0
  const blitzBestScore = blitzBest?.bestScore ?? 0
  const showBlitzCta =
    completionRate === 100 || isDailyPlanEmpty || streakStatus === 'risk' || incompleteBlitzQuestCount > 0
  const blitzHeroLabel = getBlitzHeroLabel({
    streakStatus,
    incompleteBlitzQuestCount,
    blitzBestScore,
  })
  const { action: primaryAction, kicker: heroKicker } = resolvePrimaryHomeAction({
    streakStatus,
    continuous: isContinuousOpen(allPlayableAssignments, today),
    roomForNew: lessonLimit(reviewStats.dueTomorrow + reviewStats.totalBacklogDue, aheadToday(allAssignments, today).length).closed === null,
    lessonDoneToday: completedCount > 0,
    hasPendingReviews,
    reviewDue: reviewStats.totalDue,
    reviewNew: reviewStats.newCards,
    nextAssignment,
    showBlitzCta,
    blitzBestScore,
    incompleteBlitzQuestCount,
  })
  const dayPath = buildDayPath({ reviewed: completedReviewsToday, due: reviewStats.totalDue, fresh: reviewStats.newCards, lessons: assignments, actionHref: primaryAction.href })
  const dayLine = describeDay({
    reviewed: completedReviewsToday, due: reviewStats.totalDue, lessonsDone: completedCount, lessonsLeft: pendingCount, streak, streakStatus,
  })
  // Uma decisão por vez: o secundário aponta para outra área do app, nunca para o mesmo
  // destino do botão principal (a checagem de href acontece no JSX).
  const secondaryAction =
    hasPendingReviews && nextAssignment
      ? primaryAction.href === '/review' ? { href: `/play/${nextAssignment.id}`, label: 'Abrir lição', Icon: ArrowRight } : { href: '/review', label: 'Só revisar', Icon: ArrowRight }
      : hasPendingReviews && primaryAction.href === '/continuar'
        ? { href: '/review', label: 'Só revisar', Icon: ArrowRight }
      : showBlitzCta
        ? { href: '/blitz/play', label: blitzHeroLabel, Icon: Zap }
        : { href: '/explore', label: 'Explorar', Icon: BookOpen }

  const onboardingRow = onboardingStatus.row
  const dailyGoalMinutes: OnboardingDailyGoalMinutes | null =
    onboardingRow?.daily_goal_minutes === 5 ||
    onboardingRow?.daily_goal_minutes === 10 ||
    onboardingRow?.daily_goal_minutes === 15
      ? onboardingRow.daily_goal_minutes
      : null
  const learningPlanMemory = await learningPlanMemoryPromise
  const learningProfileInput: LearningProfileInput = {
    cefrProfile,
    reviewStats,
    problemWordsCount,
    pendingAssignmentsCount: pendingCount,
    completedReviewsToday,
    streakStatus,
    dailyGoalMinutes,
    interests: onboardingRow?.interests ?? [],
    learningMemory: learningPlanMemory,
  }
  const learningProfilePlan = getLearningProfilePlan(learningProfileInput)
  void recordLearningPlanSnapshot(
    supabase,
    user.id,
    today,
    learningProfilePlan,
    learningProfileInput
  ).catch((error) => {
    logger.error('Failed to record learning plan snapshot', { userId: user.id, error })
  })
  const onboardingCompletedAt = onboardingRow?.onboarding_completed_at
  const onboardingCompletedDate = onboardingCompletedAt
    ? getAppDateString(onboardingCompletedAt)
    : null
  const showOnboardingWelcome =
    onboardingStatus.completed &&
    dailyGoalMinutes != null &&
    onboardingCompletedDate != null &&
    onboardingCompletedDate >= shiftAppDate(today, -14)

  let starterPackName: string | null = null
  let starterPackHref: string | null = null

  if (showOnboardingWelcome && onboardingRow?.starter_pack_id) {
    const [{ data: starterPack }, { data: starterAssignment }] = await Promise.all([
      supabase.from('packs').select('name').eq('id', onboardingRow.starter_pack_id).maybeSingle(),
      supabase
        .from('assignments')
        .select('id')
        .eq('user_id', user.id)
        .eq('pack_id', onboardingRow.starter_pack_id)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle(),
    ])

    starterPackName = starterPack?.name ?? null
    starterPackHref = starterAssignment?.id ? `/play/${starterAssignment.id}` : null
  }

  return (
    <div className="gm" data-granola="courses">
      <PersonalLearningSync active={dailyPlan?.reason === 'personalizing'} />
      <HomeRealtime />
      <HomeAnalytics streakStatus={streakStatus} longestStreak={longestStreak} />
      <Suspense fallback={null}>
        <HomeNotice />
      </Suspense>

      <DashboardOverview
        username={profile?.username ?? null}
        level={learningPath.currentLevel}
        day={dayPath}
        dayLine={dayLine}
        ahead={describeAhead(allAssignments, today)}
        streak={streak}
        due={reviewStats.totalDue}
        reviewed={completedReviewsToday}
        kicker={heroKicker}
        trail={trail ? <TrailMap trail={trail} level={learningPath.currentLevel} done={learningPath.doneCount} total={learningPath.totalCount} estimatedLevel={cefrProfile.level} /> : null}
        action={primaryAction}
        secondary={secondaryAction && secondaryAction.href !== primaryAction.href ? <Link href={secondaryAction.href} prefetch={false} className="gm-link">{secondaryAction.label}</Link> : null}
        plan={<TodaysStudyButton primaryAction={{ href: primaryAction.href, label: primaryAction.label, title: primaryAction.title, description: primaryAction.description }} plan={learningProfilePlan} />}
      />

      <WorkspaceSections label="Organização dos estudos" tabs={[{ id: 'curriculo', label: 'Sua trilha', description: 'Continue seu percurso, uma lição por vez.', icon: 'course', anchors: ['trilha'] }, { id: 'metas', label: 'Missões', description: 'Objetivos do dia e palavras que pedem atenção.', icon: 'target' }, { id: 'descobrir', label: 'Explorar', description: 'Conteúdos para ampliar sua prática.', icon: 'book' }]}>
        <section id="trilha" className="gm-stack scroll-mt-4" aria-label="Sua trilha">
          {profile?.role === 'admin' && (
            <div className="gm-inline-links gm-inline-links--end">
              <Link href="/admin/dashboard" transitionTypes={navForwardTransitionTypes} prefetch={false} className="gm-link">Painel do professor</Link>
            </div>
          )}
          <PracticePathEntry />
          {learningPath.totalCount > 0 ? (
            <LearningPath path={learningPath} />
          ) : isRecentSignup ? (
            <OnboardingChecklist variant="tile" />
          ) : (
            <LearningPathEmpty />
          )}
        </section>

        <div className="gm-stack">
          {showOnboardingWelcome && dailyGoalMinutes ? (
            <OnboardingWelcomeBanner
              dailyGoalMinutes={dailyGoalMinutes}
              levelSource={onboardingRow?.level_source}
              placementConfidence={onboardingRow?.placement_confidence}
              starterPackName={starterPackName}
              starterPackHref={starterPackHref}
            />
          ) : null}

          {problemWordsCount > 0 ? (
            <nav className="gm-rows" aria-label="Dificuldades">
              <Link href="/problem-words" transitionTypes={navForwardTransitionTypes} prefetch={false} className="gm-row gm-row--plain">
                <span><span className="gm-row-title">{problemWordsCount} termo{problemWordsCount === 1 ? '' : 's'} para revisar</span><span className="gm-row-meta">Seus termos mais difíceis, num lugar só.</span></span>
                <ArrowUpRight size={18} className="gm-row-arrow" aria-hidden="true" />
              </Link>
            </nav>
          ) : null}
        </div>

        <div className="gm-stack">
          <PacksHubCard isEmptyRoutine={assignments.length === 0} isRecentSignup={isRecentSignup} />
        </div>
      </WorkspaceSections>
    </div>
  )
}
