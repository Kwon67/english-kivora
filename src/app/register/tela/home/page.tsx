/* eslint-disable */
// @ts-nocheck
import '@/app/(dashboard)/home/home.css'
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
import FirstDayGuide from '@/app/(dashboard)/home/FirstDayGuide'
import HomeNotice from '@/app/(dashboard)/home/HomeNotice'
import HomeRealtime from '@/app/(dashboard)/home/HomeRealtime'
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

import { DashboardLayoutWrapper } from '@/components/layout/DashboardLayoutWrapper'
import WorkspaceMotion from '@/components/motion/WorkspaceMotion'
import { Tap, Cast, To } from './Tap'
import WorkspaceNavigation from '@/components/navigation/WorkspaceNavigation'
export const dynamic = 'force-dynamic'
function percent(value: number, total: number) {
  return total > 0 ? Math.max(0, Math.min(100, Math.round(value / total * 100))) : 0
}

function appHour() {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone: APP_TIME_ZONE, hour: '2-digit', hourCycle: 'h23' }).format(new Date()))
}


async function View({ q }: { q: Record<string, string> }) {
  const character = q.c ?? 'panda'
  const characterName = KIVORA_CHARACTERS.find(item => item.id === character)?.name
  const companion = (moment: HomeMoment) => (
    <HomeCompanion name={characterName} phrases={companionPhrases(appHour(), moment)}>
      <CharacterAvatar character={character} />
    </HomeCompanion>
  )


  if (q.v === 'first') {
    const firstDayPlan = getFirstDayPlan({ isRecentSignup: true, hasAssignedPack: true, introducedToday: 0, dailyCardsReviewed: 0, totalReviews: 0, pendingAssignments: 1, completedAssignments: 0 })
    return <div className="gm" data-granola="courses"><FirstDayGuide plan={firstDayPlan} firstName="bruce" companion={companion('lesson')} /></div>
  }
  const today = getAppDateString()
  const streak = 4, longestStreak = 9, streakStatus = 'normal', firstName = q.n ?? 'Bruce'
  const reviewStats = { totalDue: 12 }, pendingAssignments = [{}], problemWordsCount = 3, blitzBestScore = 140
  const isRecentSignup = false, hasAssignedPack = true
  const { action, kicker } = resolvePrimaryHomeAction({ streakStatus, hasPendingReviews: true, reviewDue: 12, nextAssignment: undefined, showBlitzCta: false, blitzBestScore, incompleteBlitzQuestCount: 0 })
  const dailyPercent = 52, dailyDone = 12, dailyTotal = 23
  const days = Array.from({ length: 20 }, (_, i) => ({ date: shiftAppDate(today, -i), correct: 8 + (i * 7) % 30, wrong: i % 5, selfReviews: 3, activities: 1 }))
  const activity = toActivityMap(days), behavior = buildBehavior(days, today), week = buildWeekBars(activity, today)
  const weekMax = Math.max(1, ...week.map(day => day.count)), heatmap = buildHeatmapModel(activity, HEATMAP_WEEKS_FULL, today)
  const lv = q.l ?? 'A1', order = ['A1','A2','B1','B2','C1','C2'], passed = new Set(q.l === 'fim' ? order : order.slice(0, order.indexOf(lv)))
  const path = { currentLevel: lv === 'fim' ? 'C2' : lv, doneCount: 4, totalCount: 48 }, pathPercent = 8, cefrPercent = 9
  const cefrProfile = { level: 'A1', nextLevel: 'A2', assessing: false }
  const bamboo = getBambooProgress({ currentLevel: path.currentLevel, passedLevels: passed, doneCount: 4, totalCount: 48, phrasesStudied: q.l ? 50 : 9, phrasesTotal: 100 })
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
          <Link href={action.href} prefetch={false} className="g-pill" data-testid="continue-learning">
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

export default async function Tela({ searchParams }) {
  const q = await searchParams
  if (q.phone) return <div style={{ background: '#ddd', display: 'flex', gap: 20, padding: 10 }}>{q.phone.split('|').map(u => <iframe key={u} src={'/register/tela/home?' + u} style={{ width: 390, height: 844, border: 0, background: '#fff' }} />)}</div>
  if (q.v === 'cast') return <div style={{ background: '#fbfaf5', minHeight: '100vh' }}>{(q.at ?? '0.4,0.9,1.5').split(',').map(at => <div key={at} id={'r' + at}><Cast at={Number(at)} g={q.g ?? 'signature'} /></div>)}</div>
  return <DashboardLayoutWrapper>
    <WorkspaceNavigation username="Bruce" character={q.c ?? 'panda'} isAdmin={false} />
    <main id="main-content" className="relative isolate mx-auto w-full min-w-0 bg-bg-primary font-body text-brand-dark"><WorkspaceMotion><div className="learning-home"><View q={q} />{q.to ? <To sel={q.to} /> : null}{q.tap ? <Tap rate={Number(q.tap)} secs={Number(q.secs ?? 8)} /> : null}</div></WorkspaceMotion></main>
  </DashboardLayoutWrapper>
}
