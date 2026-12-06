import { redirect } from 'next/navigation'
import { WorkspaceList, WorkspaceTableBody } from '@/components/ui/WorkspacePagination'
import WorkspaceSections from '@/components/ui/WorkspaceSections'
import { type CardReview } from '@/features/review/lib/spacedRepetition'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import { getAppDateString, getAppDayStartUtcIso, shiftAppDate } from '@/lib/timezone'
import { buildWeeklyLeaderboard, getLeaderboardTier } from '@/features/leaderboard/lib/leaderboard'
import type { SessionErrorLog } from '@/features/game/components/SessionErrorsViewer'
import type { GameSession, Pack, Profile } from '@/types/database.types'
import ExportReportButton from './ExportReportButton'
import { readReportPages } from '@/features/admin/lib/reportPagination'
import ReportsHeader from './ReportsHeader'

export const dynamic = 'force-dynamic'
export const revalidate = 0

type ReportRecentSession = GameSession & {
  profiles: Pick<Profile, 'username'> | null
  assignments:
    | {
        game_mode: string
        packs: Pick<Pack, 'name'> | null
      }
    | null
  session_errors: SessionErrorLog[]
}

type LearningResourceEventRow = {
  user_id: string
  resource_id: string
  resource_title: string
  stage: string
  level: string | null
  resource_kind: string | null
  created_at: string
}

type LearningPlanHistoryReportRow = {
  user_id: string
  plan_date: string
  stage: string
  level: string | null
  outcome_status: string
  resource_ids: string[]
}

const assignmentModeLabel: Record<string, string> = {
  multiple_choice: 'Múltipla escolha',
  flashcard: 'Flashcard',
  typing: 'Digitação',
  matching: 'Combinação',
  listening: 'Escuta',
  speaking: 'Fala',
}

function isLearningIntelligenceTableMissing(error: { message?: string; code?: string } | null) {
  if (!error) return false
  return error.code === '42P01' || /learning_resource_events|learning_plan_history/i.test(error.message || '')
}

type ReportItem = { key: string; title: string; meta: string; end: string; lang?: string }

function ReportList({ title, emphasis, empty, items }: { title: string; emphasis: string; empty: string; items: ReportItem[] }) {
  return (
    <section className="gm-admin-stack">
      <div className="gm-section-head"><h2 className="gm-h2">{title} <em>{emphasis}.</em></h2></div>
      {items.length ? (
        <ol className="gm-rows">
          {items.map((item, index) => (
            <li key={item.key} className="gm-row gm-row--static">
              <span className="gm-row-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
              <span className="gm-row-copy"><span className="gm-row-title" lang={item.lang}>{item.title}</span><span className="gm-row-meta">{item.meta}</span></span>
              <span className="gm-row-end">{item.end}</span>
            </li>
          ))}
        </ol>
      ) : <div className="gm-empty"><p className="gm-note">{empty}</p></div>}
    </section>
  )
}

export default async function AdminReportsPage() {
  const session = await createClient()
  const { data: { user } } = await session.auth.getUser()
  if (!user) redirect('/login')
  const { data: profile } = await session.from('profiles').select('role').eq('id', user.id).single()
  if (profile?.role !== 'admin') redirect('/home')

  const supabase = createAdminClient()
  if (!supabase) throw new Error('A consulta administrativa está temporariamente indisponível.')
  const today = getAppDateString()
  const thirtyDaysAgo = shiftAppDate(today, -30)

  const [membersResult, reviewsResult, sessionsResult, resourceEventsResult, planHistoryResult] = await Promise.all([
    readReportPages((from, to) => supabase.from('profiles').select('id, username, role').order('username').order('id').range(from, to)),
    readReportPages((from, to) => supabase
      .from('card_reviews')
      .select('*')
      .gte('review_date', getAppDayStartUtcIso(thirtyDaysAgo))
      .order('review_date', { ascending: false }).order('id').range(from, to)),
    readReportPages((from, to) => supabase
      .from('game_sessions')
      .select('*, profiles(username), assignments(game_mode, packs(name)), session_errors(*, cards(english_phrase, portuguese_translation, audio_url))')
      .gte('completed_at', getAppDayStartUtcIso(thirtyDaysAgo))
      .order('completed_at', { ascending: false }).order('id').range(from, to)),
    supabase
      .from('learning_resource_events')
      .select('user_id,resource_id,resource_title,stage,level,resource_kind,created_at')
      .gte('created_at', getAppDayStartUtcIso(thirtyDaysAgo))
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('learning_plan_history')
      .select('user_id,plan_date,stage,level,outcome_status,resource_ids')
      .gte('plan_date', thirtyDaysAgo)
      .order('plan_date', { ascending: false })
      .limit(200),
  ])

  const resourceEventsError = resourceEventsResult.error
  const planHistoryError = planHistoryResult.error
  if (
    membersResult.error ||
    reviewsResult.error ||
    sessionsResult.error ||
    (resourceEventsError && !isLearningIntelligenceTableMissing(resourceEventsError)) ||
    (planHistoryError && !isLearningIntelligenceTableMissing(planHistoryError))
  ) {
    console.error('Admin reports query failed', {
      membersError: membersResult.error,
      reviewsError: reviewsResult.error,
      sessionsError: sessionsResult.error,
      resourceEventsError,
      planHistoryError,
    })
    throw new Error('Falha ao carregar os relatórios administrativos.')
  }

  const members = (membersResult.data ?? []).filter((member) => member.role !== 'admin')
  const reviews = (reviewsResult.data ?? []) as CardReview[]
  const typedRecentSessions = (sessionsResult.data ?? []) as unknown as ReportRecentSession[]
  const resourceEvents = resourceEventsError
    ? []
    : (resourceEventsResult.data ?? []) as LearningResourceEventRow[]
  const planHistory = planHistoryError
    ? []
    : (planHistoryResult.data ?? []) as LearningPlanHistoryReportRow[]

  const todayReviews = reviews.filter((review) => getAppDateString(review.review_date) === today)
  const todayResourceEvents = resourceEvents.filter((event) => getAppDateString(event.created_at) === today)
  const totalQuality = reviews.reduce((sum, review) => sum + review.quality, 0)
  const averageQuality = reviews.length > 0 ? totalQuality / reviews.length : 0
  const successRate =
    reviews.length > 0 ? Math.round((reviews.filter((review) => review.quality >= 3).length / reviews.length) * 100) : 0
  const bestRepetition = reviews.reduce((best, review) => Math.max(best, review.repetitions), 0)

  const memberRows = members.map((member) => {
    const memberReviews = reviews.filter((review) => review.user_id === member.id)
    const memberQualityTotal = memberReviews.reduce((sum, review) => sum + review.quality, 0)
    const memberAverageQuality = memberReviews.length > 0 ? memberQualityTotal / memberReviews.length : 0
    const memberGoodReviews = memberReviews.filter((review) => review.quality >= 3).length
    const memberGoodRate = memberReviews.length > 0
      ? Math.round((memberGoodReviews / memberReviews.length) * 100)
      : 0

    return {
      id: member.id,
      username: member.username,
      reviews: memberReviews.length,
      averageQuality: memberAverageQuality,
      goodRate: memberGoodRate,
      bestRepetition: memberReviews.reduce((best, review) => Math.max(best, review.repetitions), 0),
    }
  })

  const weaknessCardMap = new Map<string, { id: string; en: string; pt: string; count: number }>()
  const packWeaknessMap = new Map<string, { packName: string; correct: number; wrong: number; sessions: number }>()
  const memberModeWeaknessMap = new Map<string, { username: string; modeLabel: string; correct: number; wrong: number; sessions: number }>()

  for (const session of typedRecentSessions) {
    const packName = session.assignments?.packs?.name || null
    const modeLabel = assignmentModeLabel[session.assignments?.game_mode || ''] || session.assignments?.game_mode || 'Outro'
    const username = session.profiles?.username || 'Membro'

    if (packName) {
      const existing = packWeaknessMap.get(packName) || { packName, correct: 0, wrong: 0, sessions: 0 }
      existing.correct += session.correct_answers
      existing.wrong += session.wrong_answers
      existing.sessions += 1
      packWeaknessMap.set(packName, existing)
    }

    const memberModeKey = `${username}:${modeLabel}`
    const memberModeExisting = memberModeWeaknessMap.get(memberModeKey) || { username, modeLabel, correct: 0, wrong: 0, sessions: 0 }
    memberModeExisting.correct += session.correct_answers
    memberModeExisting.wrong += session.wrong_answers
    memberModeExisting.sessions += 1
    memberModeWeaknessMap.set(memberModeKey, memberModeExisting)

    for (const error of session.session_errors || []) {
      if (!error.card_id || !error.cards) continue
      const existing = weaknessCardMap.get(error.card_id) || {
        id: error.card_id,
        en: error.cards.english_phrase,
        pt: error.cards.portuguese_translation,
        count: 0,
      }
      existing.count += 1
      weaknessCardMap.set(error.card_id, existing)
    }
  }

  const topWeakCards = [...weaknessCardMap.values()].sort((a, b) => b.count - a.count).slice(0, 5)
  const weakestPacks = [...packWeaknessMap.values()]
    .map((item) => ({
      ...item,
      total: item.correct + item.wrong,
      accuracy: item.correct + item.wrong > 0 ? Math.round((item.correct / (item.correct + item.wrong)) * 100) : 0,
    }))
    .filter((item) => item.total > 0)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 5)
  const weakestMemberModes = [...memberModeWeaknessMap.values()]
    .map((item) => ({
      ...item,
      total: item.correct + item.wrong,
      accuracy: item.correct + item.wrong > 0 ? Math.round((item.correct / (item.correct + item.wrong)) * 100) : 0,
    }))
    .filter((item) => item.total > 0)
    .sort((a, b) => a.accuracy - b.accuracy)
    .slice(0, 5)

  const resourceOpenMap = new Map<string, { resourceId: string; title: string; opens: number; level: string | null; kind: string | null }>()
  const resourceStageMap = new Map<string, number>()

  for (const event of resourceEvents) {
    const existing = resourceOpenMap.get(event.resource_id) || {
      resourceId: event.resource_id,
      title: event.resource_title,
      opens: 0,
      level: event.level,
      kind: event.resource_kind,
    }
    existing.opens += 1
    resourceOpenMap.set(event.resource_id, existing)
    resourceStageMap.set(event.stage, (resourceStageMap.get(event.stage) ?? 0) + 1)
  }

  const topLearningResources = [...resourceOpenMap.values()]
    .sort((a, b) => b.opens - a.opens)
    .slice(0, 5)
  const resourceStageRows = [...resourceStageMap.entries()]
    .map(([stage, opens]) => ({ stage, opens }))
    .sort((a, b) => b.opens - a.opens)
    .slice(0, 4)
  const planOutcomeMap = new Map<string, number>()
  const stalledPlanRows = planHistory
    .filter((plan) => plan.outcome_status === 'stalled')
    .slice(0, 5)
  const memberNameById = new Map(members.map((member) => [member.id, member.username || 'Membro']))

  for (const plan of planHistory) {
    planOutcomeMap.set(plan.outcome_status, (planOutcomeMap.get(plan.outcome_status) ?? 0) + 1)
  }

  const planOutcomeRows = [...planOutcomeMap.entries()]
    .map(([status, count]) => ({ status, count }))
    .sort((a, b) => b.count - a.count)

  const weeklyLeaderboard = buildWeeklyLeaderboard(
    members.map((m) => ({ id: m.id, username: m.username })),
    typedRecentSessions.map((s) => ({
      user_id: s.user_id,
      correct_answers: s.correct_answers,
      wrong_answers: s.wrong_answers,
      max_streak: s.max_streak,
    }))
  ).slice(0, 8)

  const planLabels = { pending: 'Aguardando evidências', engaged: 'Em prática', improved: 'Indicadores melhoraram', stalled: 'Sem mudança observada' } as Record<string, string>

  return (
    <div className="gm gm--wide gm-admin gm-admin-reports" data-granola="admin">
      <ReportsHeader
        action={
          <ExportReportButton
            memberRows={memberRows}
            totalMembers={members.length}
            todayReviews={todayReviews.length}
            averageQuality={averageQuality}
            successRate={successRate}
            bestRepetition={bestRepetition}
            totalReviews={reviews.length}
            totalGoodReviews={reviews.filter((review) => review.quality >= 3).length}
          />
        }
      />

      <dl className="gm-stats gm-stats--four" aria-label="Resumo dos últimos 30 dias">
        <div><dt>Notas SRS 3 ou mais</dt><dd>{reviews.length ? <>{successRate}<small>%</small></> : '—'}</dd></div>
        <div><dt>Nota média SRS</dt><dd>{reviews.length ? <>{averageQuality.toFixed(1).replace(".", ",")}<small>/5</small></> : '—'}</dd></div>
        <div><dt>Cards revisados hoje</dt><dd>{todayReviews.length}</dd></div>
        <div><dt>Sessões</dt><dd>{typedRecentSessions.length}</dd></div>
      </dl>

      <WorkspaceSections label="Áreas dos relatórios" tabs={[{"id":"resumo","label":"Resumo","description":"Indicadores SRS usam o último estado de cada card por pessoa no período. Não somam todas as tentativas nem medem proficiência. Um traço indica ausência de dados.","icon":"chart","anchors":[]},{"id":"classificacao","label":"Ranking","description":"Desempenho da semana, com pontuação e precisão.","icon":"trophy","anchors":["ranking"]},{"id":"diagnostico","label":"Aprendizado","description":"Dificuldades por frase, pack e modo de prática.","icon":"target","anchors":[]},{"id":"recursos","label":"Recursos IA","description":"Uso de recursos e resultados dos planos.","icon":"sparkles","anchors":[]},{"id":"alunos","label":"Por membro","description":"Nota média de 0 a 5 e percentual de notas a partir de 3.","icon":"users","anchors":["membros"]}]} >
        <dl className="gm-admin-facts gm-admin-facts--figures">
          <div><dt>Membros</dt><dd>{members.length}</dd></div>
          <div><dt>Cards acompanhados</dt><dd>{reviews.length.toLocaleString('pt-BR')}</dd></div>
          <div><dt>Recursos abertos hoje</dt><dd>{todayResourceEvents.length}</dd></div>
          <div><dt>Planos sem mudança</dt><dd>{stalledPlanRows.length}</dd></div>
        </dl>

        <section id="ranking" aria-labelledby="ranking-title" className="scroll-mt-4">
          <div className="gm-section-head">
            <h2 id="ranking-title" className="gm-h2">Ranking da <em>semana.</em></h2>
            <span className="gm-head-meta">Últimos 7 dias</span>
          </div>
          {weeklyLeaderboard.length > 0 ? (
            <WorkspaceList as="ol" className="gm-rows">
              {weeklyLeaderboard.map((entry) => (
                <li key={entry.userId} className="gm-row gm-row--static" data-state={entry.rank === 1 ? 'current' : undefined}>
                  <span className="gm-row-index" aria-hidden="true">{entry.rank}º</span>
                  <span className="gm-row-copy">
                    <span className="gm-row-title">{entry.username}</span>
                    <span className="gm-row-meta">{getLeaderboardTier(entry.score)} · {entry.sessions} sessões · {entry.accuracy}% de precisão</span>
                  </span>
                  <span className="gm-row-end"><span className="gm-row-score">{entry.score}</span> pts</span>
                </li>
              ))}
            </WorkspaceList>
          ) : <div className="gm-empty"><p className="gm-note">Ainda não há dados suficientes para o ranking semanal.</p></div>}
        </section>

        <div className="gm-admin-columns">
          <ReportList title="Frases com mais" emphasis="dificuldade" empty="Nenhum card crítico identificado." items={topWeakCards.map((card) => ({ key: card.id, title: card.en, meta: card.pt, end: `${card.count}x`, lang: 'en' }))} />
          <ReportList title="Packs com menor" emphasis="acerto" empty="Sem dados de packs no período." items={weakestPacks.map((pack) => ({ key: pack.packName, title: pack.packName, meta: `${pack.sessions} sessões`, end: `${pack.accuracy}%` }))} />
          <ReportList title="Alunos por" emphasis="modalidade" empty="Sem dados de modos de jogo." items={weakestMemberModes.map((entry) => ({ key: `${entry.username}-${entry.modeLabel}`, title: entry.username, meta: entry.modeLabel, end: `${entry.accuracy}%` }))} />
        </div>

        <div className="gm-admin-columns">
          <section aria-labelledby="resources-title" className="gm-admin-stack">
            <div className="gm-section-head"><h2 id="resources-title" className="gm-h2">Recursos mais <em>abertos.</em></h2></div>
            {topLearningResources.length ? (
              <ol className="gm-rows">
                {topLearningResources.map((resource, index) => (
                  <li key={resource.resourceId} className="gm-row gm-row--static">
                    <span className="gm-row-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                    <span className="gm-row-copy"><span className="gm-row-title">{resource.title}</span><span className="gm-row-meta">{[resource.level, resource.kind].filter(Boolean).join(' · ') || 'Recurso'}</span></span>
                    <span className="gm-row-end"><span className="gm-row-score">{resource.opens}</span></span>
                  </li>
                ))}
              </ol>
            ) : <div className="gm-empty"><p className="gm-note">Nenhum recurso inteligente aberto no período.</p></div>}
            {resourceStageRows.length > 0 ? (
              <details className="gm-fold">
                <summary>Aberturas por etapa</summary>
                <dl className="gm-admin-breakdown">{resourceStageRows.map((row) => <div key={row.stage}><dt>{row.stage}</dt><dd>{row.opens}</dd></div>)}</dl>
              </details>
            ) : null}
          </section>
          <section aria-labelledby="plans-title" className="gm-admin-stack">
            <div className="gm-section-head"><h2 id="plans-title" className="gm-h2">Resultado dos <em>planos.</em></h2></div>
            {planOutcomeRows.length > 0 ? (
              <dl className="gm-admin-breakdown">{planOutcomeRows.map((row) => <div key={row.status}><dt>{planLabels[row.status] || 'Sem classificação'}</dt><dd>{row.count}</dd></div>)}</dl>
            ) : null}
            {stalledPlanRows.length > 0 ? (
              <details className="gm-fold">
                <summary>Planos sem mudança observada <span className="gm-head-meta">{stalledPlanRows.length}</span></summary>
                <ol className="gm-rows">
                  {stalledPlanRows.map((plan) => (
                    <li key={`${plan.user_id}-${plan.plan_date}-${plan.stage}`} className="gm-row gm-row--static gm-row--plain">
                      <span className="gm-row-copy"><span className="gm-row-title">{memberNameById.get(plan.user_id) ?? 'Membro'}</span><span className="gm-row-meta">{plan.stage}{plan.level ? ` · ${plan.level}` : ''}</span></span>
                      <span className="gm-row-end">{plan.plan_date}</span>
                    </li>
                  ))}
                </ol>
              </details>
            ) : null}
            {planHistory.length === 0 ? <div className="gm-empty"><p className="gm-note">Nenhum plano inteligente registrado no período.</p></div> : null}
          </section>
        </div>

        <section id="membros" aria-labelledby="members-title" className="scroll-mt-4">
          <div className="gm-section-head"><h2 id="members-title" className="gm-h2">Revisão por <em>membro.</em></h2></div>
          <div className="admin-table-scroll overflow-x-auto" role="region" aria-label="Resumo por membro" tabIndex={0}>
            <table role="table" className="admin-responsive-table">
              <thead>
                <tr>
                  <th scope="col" className="text-left">Membro</th>
                  <th scope="col">Cards revisados</th>
                  <th scope="col">Nota média SRS</th>
                  <th scope="col">Notas 3 ou mais</th>
                  <th scope="col">Maior repetição</th>
                </tr>
              </thead>
              <WorkspaceTableBody pageSize={6} columns={5}>
                {memberRows.length === 0 && (
                  <tr><td colSpan={5}>Nenhum membro no relatório.</td></tr>
                )}
                {memberRows.map(
                  (row) =>
                    (row.reviews > 0 || row.username) && (
                      <tr key={row.id} className="report-member">
                        <td data-label="Membro" className="gm-admin-cell-name">{row.username}</td>
                        <td data-label="Cards revisados" className="text-center">{row.reviews}</td>
                        <td data-label="Nota média SRS" className="text-center">{row.reviews ? `${row.averageQuality.toFixed(1).replace(".", ",")}/5` : '—'}</td>
                        <td data-label="Notas 3 ou mais" className="text-center">{row.reviews ? `${row.goodRate}%` : '—'}</td>
                        <td data-label="Maior repetição" className="text-center">{row.bestRepetition}</td>
                      </tr>
                    )
                )}
              </WorkspaceTableBody>
            </table>
          </div>
        </section>
      </WorkspaceSections>
    </div>
  )
}
