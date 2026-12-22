import { redirect } from 'next/navigation'
import { WorkspaceTableBody } from '@/components/ui/WorkspacePagination'
import WorkspaceSections from '@/components/ui/WorkspaceSections'
import { type CardReview } from '@/features/review/lib/spacedRepetition'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import { formatAppDate, getAppDateString, getAppDayStartUtcIso, shiftAppDate } from '@/lib/timezone'
import { buildWeeklyLeaderboard, getLeaderboardTier } from '@/features/leaderboard/lib/leaderboard'
import type { SessionErrorLog } from '@/features/game/components/SessionErrorsViewer'
import type { GameSession, Pack, Profile } from '@/types/database.types'
import ExportReportButton from './ExportReportButton'
import { readReportPages } from '@/features/admin/lib/reportPagination'
import '@/features/home/components/week-grove.css'
import Link from 'next/link'
import AdminBand from '@/features/admin/components/AdminBand'
import AdminHeader from '@/features/admin/components/AdminHeader'
import AdminScene from '@/features/admin/motion/AdminScene'
import { TenLeaves } from '@/features/home/components/WeekGrove'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'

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

type ReportItem = { key: string; title: string; meta: string; lang?: string } & ({ end: number } | { accuracy: number })

/** A short list between hairlines. A share of right answers is drawn as leaves; anything else is a figure. */
function ReportList({ id, title, mark, note, empty, items }: { id: string; title: string; mark: string; note: string; empty: string; items: ReportItem[] }) {
  const rows = items.map(item => 'accuracy' in item ? (
    <li key={item.key}>
      <div><span>{item.title} <small>{item.meta}</small></span><strong>{item.accuracy}%</strong></div>
      <TenLeaves filled={Math.round(item.accuracy / 10)} />
    </li>
  ) : (
    <li key={item.key} className="gm-row gm-row--static gm-row--plain">
      <span className="gm-row-copy"><span className="gm-row-title" lang={item.lang}>{item.title}</span><span className="gm-row-meta">{item.meta}</span></span>
      <span className="gm-row-end"><span className="ka-figure">{item.end}<small>×</small></span></span>
    </li>
  ))
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="k-title k-title--sm">{title} <em>{mark}</em></h2>
      <p className="k-line">{items.length ? note : empty}</p>
      {!items.length ? null : 'accuracy' in items[0]
        ? <AdminScene play="leaves"><ol className="gm-skill-bars">{rows}</ol></AdminScene>
        : <ol className="gm-rows gm-rows--paper ka-list">{rows}</ol>}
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

  const leaderboard = buildWeeklyLeaderboard(
    members.map((m) => ({ id: m.id, username: m.username })),
    typedRecentSessions.map((s) => ({
      user_id: s.user_id,
      correct_answers: s.correct_answers,
      wrong_answers: s.wrong_answers,
      max_streak: s.max_streak,
    }))
  ).filter((entry) => entry.sessions > 0).slice(0, 8)

  const planLabels = { pending: 'Aguardando respostas', engaged: 'Em prática', improved: 'Indicadores melhoraram', stalled: 'Sem mudança observada' } as Record<string, string>
  const kindLabels = { video: 'Vídeo', series: 'Série', reading: 'Leitura', shadowing: 'Repetir em voz alta', listening: 'Escuta' } as Record<string, string>
  const topPoints = leaderboard[0]?.score ?? 0
  const topOpens = topLearningResources[0]?.opens ?? 0
  const cards = (count: number) => `${count.toLocaleString('pt-BR')} ${count === 1 ? 'card' : 'cards'}`

  return (
    <div className="gm gm--wide ka" data-granola="admin">
      <AdminHeader area="Relatórios · últimos 30 dias" title="O que eles" mark="aprenderam." description="Memória, precisão e onde cada um está tropeçando.">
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
      </AdminHeader>

      <AdminBand
        id="memoria-title"
        value={reviews.length ? successRate : null}
        title={reviews.length ? 'ficou na' : 'Nenhuma revisão'}
        mark={reviews.length ? 'memória.' : 'no mês.'}
        note={reviews.length ? `${cards(reviews.filter((review) => review.quality >= 3).length)} com nota 3 ou mais, de ${cards(reviews.length)} em revisão.` : 'Quando alguém revisar uma frase, a memória da turma aparece aqui.'}
      />

      <dl className="gm-stats ka-stats" aria-label="Resumo dos últimos 30 dias">
        <div><dt>Nota média</dt><dd>{reviews.length ? <>{averageQuality.toFixed(1).replace('.', ',')}<small>/5</small></> : '—'}</dd></div>
        <div><dt>Revisados hoje</dt><dd>{todayReviews.length}</dd></div>
        <div><dt>Partidas</dt><dd>{typedRecentSessions.length}</dd></div>
        <div><dt>Alunos</dt><dd>{members.length}</dd></div>
      </dl>

      <WorkspaceSections label="Áreas dos relatórios" tabs={[
        { id: 'resumo', label: 'Resumo', description: '', icon: 'chart', anchors: [] },
        { id: 'classificacao', label: 'Ranking', description: '', icon: 'trophy', anchors: ['ranking'] },
        { id: 'diagnostico', label: 'Aprendizado', description: '', icon: 'target', anchors: [] },
        { id: 'recursos', label: 'Recursos IA', description: '', icon: 'sparkles', anchors: [] },
        { id: 'alunos', label: 'Por membro', description: '', icon: 'users', anchors: ['membros'] },
      ]}>
        <section aria-labelledby="resumo-title">
          <h2 id="resumo-title" className="k-title k-title--sm">O mês <em>em números.</em></h2>
          <dl className="gm-figures">
            <div><dt>Cards acompanhados</dt><dd>{reviews.length.toLocaleString('pt-BR')}</dd></div>
            <div><dt>Maior repetição de um card</dt><dd>{bestRepetition}</dd></div>
            <div><dt>Recursos abertos hoje</dt><dd>{todayResourceEvents.length}</dd></div>
            <div><dt>Planos sem mudança</dt><dd>{stalledPlanRows.length}</dd></div>
          </dl>
          <p className="ka-hint">As notas vão de 0 a 5 e usam o último estado de cada card por pessoa. Não somam todas as tentativas nem medem proficiência. Um traço indica ausência de dados.</p>
        </section>

        <section id="ranking" aria-labelledby="ranking-title" className="ka-anchor">
          <h2 id="ranking-title" className="k-title k-title--sm">Quem mais <em>praticou.</em></h2>
          <p className="k-line">{leaderboard.length > 0 ? 'Pontos dos últimos 30 dias, por acerto e sequência.' : 'Ainda não há partidas suficientes para um ranking.'}</p>
          {leaderboard.length > 0 ? (
            <ol className="ka-bars">
              {leaderboard.map((entry) => (
                <li key={entry.userId} className="ka-bar">
                  <Link href={`/admin/members/${entry.userId}`} transitionTypes={navForwardTransitionTypes}>
                    <span className="ka-bar-name">{entry.username}</span>
                    <span className="ka-figure">{entry.score.toLocaleString('pt-BR')}<small> pts</small></span>
                    <span className="ka-bar-line" aria-hidden="true"><span className="ka-bar-fill" style={{ transform: `scaleX(${topPoints > 0 ? Math.max(0, entry.score / topPoints) : 0})` }} /></span>
                    <span className="ka-bar-meta">{getLeaderboardTier(entry.score)} · {entry.sessions} {entry.sessions === 1 ? 'partida' : 'partidas'} · {entry.accuracy}% de acerto</span>
                  </Link>
                </li>
              ))}
            </ol>
          ) : null}
        </section>

        <div className="ka-stack">
          <ReportList id="frases-title" title="Frases que mais" mark="escapam." note="Quantas vezes cada uma foi errada." empty="Nenhuma frase se destacou pelos erros no período."
            items={topWeakCards.map((card) => ({ key: card.id, title: card.en, meta: card.pt, end: card.count, lang: 'en' }))} />
          <ReportList id="packs-title" title="Packs mais" mark="difíceis." note="Do menor acerto para o maior." empty="Sem partidas de pack no período."
            items={weakestPacks.map((pack) => ({ key: pack.packName, title: pack.packName, meta: `${pack.sessions} ${pack.sessions === 1 ? 'partida' : 'partidas'}`, accuracy: pack.accuracy }))} />
          <ReportList id="modos-title" title="Onde cada um" mark="tropeça." note="Aluno e tipo de prática com menor acerto." empty="Sem partidas no período."
            items={weakestMemberModes.map((entry) => ({ key: `${entry.username}-${entry.modeLabel}`, title: entry.username, meta: entry.modeLabel.toLowerCase(), accuracy: entry.accuracy }))} />
        </div>

        <div className="ka-stack">
          <section aria-labelledby="resources-title">
            <h2 id="resources-title" className="k-title k-title--sm">Recursos mais <em>abertos.</em></h2>
            <p className="k-line">{topLearningResources.length ? 'O que os alunos abriram por indicação do plano.' : 'Nenhum recurso do plano foi aberto no período.'}</p>
            {topLearningResources.length ? (
              <ol className="ka-bars">
                {topLearningResources.map(resource => (
                  <li key={resource.resourceId} className="ka-bar">
                    <div>
                      <span className="ka-bar-name">{resource.title}</span>
                      <span className="ka-figure">{resource.opens}<small>×</small></span>
                      <span className="ka-bar-line" aria-hidden="true"><span className="ka-bar-fill" style={{ transform: `scaleX(${resource.opens / topOpens})` }} /></span>
                      <span className="ka-bar-meta">{[resource.level, resource.kind ? kindLabels[resource.kind] ?? resource.kind : null].filter(Boolean).join(' · ') || 'Recurso'}</span>
                    </div>
                  </li>
                ))}
              </ol>
            ) : null}
            {resourceStageRows.length > 0 ? (
              <details className="gm-fold ka-fold">
                <summary>Aberturas por etapa</summary>
                <dl className="ka-facts">{resourceStageRows.map((row) => <div key={row.stage}><dt>{row.stage}</dt><dd>{row.opens}</dd></div>)}</dl>
              </details>
            ) : null}
          </section>
          <section aria-labelledby="plans-title">
            <h2 id="plans-title" className="k-title k-title--sm">No que os planos <em>deram.</em></h2>
            <p className="k-line">{planHistory.length ? `${planHistory.length} ${planHistory.length === 1 ? 'plano acompanhado' : 'planos acompanhados'} no período.` : 'Nenhum plano registrado no período.'}</p>
            {planOutcomeRows.length > 0 ? (
              <dl className="ka-facts">{planOutcomeRows.map((row) => <div key={row.status}><dt>{planLabels[row.status] || 'Sem classificação'}</dt><dd>{row.count}</dd></div>)}</dl>
            ) : null}
            {stalledPlanRows.length > 0 ? (
              <details className="gm-fold ka-fold">
                <summary>Quem está sem mudança <span className="gm-head-meta">{stalledPlanRows.length}</span></summary>
                <ol className="ka-plain-rows">
                  {stalledPlanRows.map((plan) => (
                    <li key={`${plan.user_id}-${plan.plan_date}-${plan.stage}`}>
                      <span><strong>{memberNameById.get(plan.user_id) ?? 'Membro'}</strong><small>{plan.stage}{plan.level ? ` · ${plan.level}` : ''}</small></span>
                      <small>{formatAppDate(`${plan.plan_date}T12:00:00Z`, { day: 'numeric', month: 'short' }).replaceAll('.', '')}</small>
                    </li>
                  ))}
                </ol>
              </details>
            ) : null}
          </section>
        </div>

        <section id="membros" aria-labelledby="members-title" className="ka-anchor">
          <h2 id="members-title" className="k-title k-title--sm">Revisão por <em>aluno.</em></h2>
          <p className="k-line">{memberRows.length ? 'Nota média de 0 a 5 e a parte dos cards com nota 3 ou mais.' : 'Nenhum aluno cadastrado ainda.'}</p>
          {memberRows.length ? (
            <div className="ka-table" role="region" aria-label="Resumo por membro" tabIndex={0}>
              <table role="table">
                <thead role="rowgroup">
                  <tr role="row">
                    <th role="columnheader" scope="col">Aluno</th>
                    <th role="columnheader" scope="col">Cards</th>
                    <th role="columnheader" scope="col">Nota média</th>
                    <th role="columnheader" scope="col">Nota 3 ou mais</th>
                    <th role="columnheader" scope="col">Maior repetição</th>
                  </tr>
                </thead>
                <WorkspaceTableBody pageSize={8} columns={5}>
                  {memberRows.map((row) => (row.reviews > 0 || row.username) && (
                    <tr key={row.id} role="row">
                      <th role="rowheader" scope="row"><Link href={`/admin/members/${row.id}`} transitionTypes={navForwardTransitionTypes}>{row.username}</Link></th>
                      <td role="cell" data-label="Cards">{row.reviews}</td>
                      <td role="cell" data-label="Nota média">{row.reviews ? row.averageQuality.toFixed(1).replace('.', ',') : '—'}</td>
                      <td role="cell" data-label="Nota 3 ou mais">{row.reviews ? `${row.goodRate}%` : '—'}</td>
                      <td role="cell" data-label="Maior repetição">{row.bestRepetition}</td>
                    </tr>
                  ))}
                </WorkspaceTableBody>
              </table>
            </div>
          ) : null}
        </section>
      </WorkspaceSections>
    </div>
  )
}
