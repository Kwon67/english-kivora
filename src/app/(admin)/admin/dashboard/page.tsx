import { WorkspaceList } from '@/components/ui/WorkspacePagination'
import Link from 'next/link'
import { ArrowRight, ArrowUpRight, BarChart3, ClipboardList, Library, Sprout, Users } from 'lucide-react'
import DateFilter from './DateFilter'
import AdminDashboardHeader from './AdminDashboardHeader'
import { isAssignmentCompleted } from '@/features/game/lib/assignmentStatus'
import { summarizeRecentAccuracy } from '@/features/admin/lib/recentAccuracy'
import { isPlayableAssignmentGameMode } from '@/features/review/lib/reviewSchedules'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import {
  formatAppDate,
  formatAppDateTime,
  getAppDateString,
  getAppDayStartUtcIso,
  shiftAppDate,
} from '@/lib/timezone'
import type {
  Assignment,
  GameSession,
  Pack,
  Profile,
} from '@/types/database.types'
import { redirect } from 'next/navigation'

const DASHBOARD_MEMBER_SELECT = 'id, username, role, last_seen_at' as const

export const dynamic = 'force-dynamic'
export const revalidate = 0

type DashboardMember = Pick<
  Profile,
  'id' | 'username' | 'role' | 'last_seen_at'
>

type DashboardAssignment = Assignment & {
  packs: Pack
  profiles: Pick<Profile, 'id' | 'username'>
  game_sessions: GameSession[]
}

type DashboardRecentSession = GameSession & {
  profiles: Pick<Profile, 'username'> | null
  assignments: {
    game_mode: string
    packs: Pick<Pack, 'name'> | null
  } | null
}

function getLatestSession(sessions: GameSession[] = []) {
  return (
    [...sessions].sort(
      (a, b) =>
        new Date(b.completed_at).getTime() - new Date(a.completed_at).getTime(),
    )[0] ?? null
  )
}


function getCompletionPct(completed: number, total: number) {
  if (total <= 0) return 0
  return Math.round((completed / total) * 100)
}

export default async function AdminDashboard({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>
}) {
  const sessionClient = await createClient()
  const {
    data: { user },
  } = await sessionClient.auth.getUser()
  if (!user) redirect('/login')

  const { data: adminProfile } = await sessionClient
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .single()

  if (adminProfile?.role !== 'admin') redirect('/home')

  const supabase = createAdminClient()
  if (!supabase) throw new Error('A consulta administrativa está temporariamente indisponível.')
  const today = getAppDateString()
  const todayLabel = formatAppDate(new Date(), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  const { date: filterDate } = await searchParams
  const activeDate = filterDate || null

  const { data: members, error: membersError } = await supabase
    .from('profiles')
    .select(DASHBOARD_MEMBER_SELECT)
    .order('username')

  let query = supabase
    .from('assignments')
    .select('*, packs(*), profiles(id, username), game_sessions(*)')
    .order('assigned_date', { ascending: false })

  if (activeDate) {
    query = query.eq('assigned_date', activeDate)
  } else {
    query = query.limit(200)
  }

  const { data: assignments, error: assignmentsError } = await query

  const analyticsSince = shiftAppDate(today, -30)

  const { data: recentSessions, error: recentSessionsError } = await supabase
    .from('game_sessions')
    .select('*, profiles(username), assignments(game_mode, packs(name))')
    .gte('completed_at', getAppDayStartUtcIso(analyticsSince))
    .order('completed_at', { ascending: false })

  if (membersError || assignmentsError || recentSessionsError) {
    console.error('Admin dashboard query failed', {
      membersError,
      assignmentsError,
      recentSessionsError,
    })

    throw new Error('Falha ao carregar os dados do painel administrativo.')
  }

  const visibleAssignments = (
    (assignments as DashboardAssignment[] | null) || []
  ).filter((assignment) => isPlayableAssignmentGameMode(assignment.game_mode))
  const typedRecentSessions = (recentSessions ??
    []) as unknown as DashboardRecentSession[]
  const todayAssignments = visibleAssignments.filter(
    (a) => a.assigned_date === today,
  )
  const todayCompleted = todayAssignments.filter((a) =>
    isAssignmentCompleted(a.status),
  ).length
  const completionRate =
    todayAssignments.length > 0
      ? Math.round((todayCompleted / todayAssignments.length) * 100)
      : 0
  const recentAccuracy = summarizeRecentAccuracy(typedRecentSessions)
  const totalCorrect = recentAccuracy.correct
  const memberCount = members?.length || 0

  type MemberRow = {
    memberId: string
    username: string
    totalCorrect: number
    totalWrong: number
    bestStreak: number
    sessions: number
    completedAssignments: number
    totalAssignments: number
    allCompleted: boolean
    hasAny: boolean
    lastCompletedAt: string | null
    assignmentIds: string[]
  }

  const memberRows: MemberRow[] = (members ?? []).map(
    (member: DashboardMember) => {
      const memberAssignments =
        visibleAssignments?.filter((a) => a.user_id === member.id) ?? []

      const completedAssignments = memberAssignments.filter((a) =>
        isAssignmentCompleted(a.status),
      )
      const latestSessions = completedAssignments
        .map((a) => getLatestSession(a.game_sessions ?? []))
        .filter((session): session is GameSession => session !== null)

      const tCorrect = latestSessions.reduce(
        (s, gs) => s + gs.correct_answers,
        0,
      )
      const tWrong = latestSessions.reduce((s, gs) => s + gs.wrong_answers, 0)
      const bestStreak = latestSessions.reduce(
        (b, gs) => Math.max(b, gs.max_streak),
        0,
      )
      const lastCompletedAt =
        latestSessions
          .map((gs) => gs.completed_at)
          .sort()
          .at(-1) ?? null

      return {
        memberId: member.id,
        username: member.username,
        totalCorrect: tCorrect,
        totalWrong: tWrong,
        bestStreak,
        sessions: latestSessions.length,
        completedAssignments: completedAssignments.length,
        totalAssignments: memberAssignments.length,
        allCompleted:
          memberAssignments.length > 0 &&
          completedAssignments.length === memberAssignments.length,
        hasAny: memberAssignments.length > 0,
        lastCompletedAt,
        assignmentIds: memberAssignments.map((a) => a.id),
      }
    },
  )

  memberRows.sort((a, b) => {
    if (a.hasAny && !b.hasAny) return -1
    if (!a.hasAny && b.hasAny) return 1
    return a.username.localeCompare(b.username)
  })

  const activeToday = memberRows.filter((row) => {
    if (!row.lastCompletedAt) return false
    return getAppDateString(new Date(row.lastCompletedAt)) === today
  }).length

  const inProgressCount = memberRows.filter(
    (row) => row.hasAny && !row.allCompleted,
  ).length

  // Mesmas sessões e mesma janela do "Acertos em 30 dias" lá em cima: o ranking fecha com o total.
  const spotlight = (members ?? [])
    .map((member: DashboardMember) => ({
      memberId: member.id,
      username: member.username,
      ...(recentAccuracy.byMember.get(member.id) ?? { correct: 0, wrong: 0, bestStreak: 0 }),
    }))
    .filter((row) => row.correct > 0)
    .sort((a, b) => b.correct - a.correct)
    .slice(0, 3)



  const withTasks = memberRows.filter((row) => row.hasAny)
  const withoutTasks = memberRows.filter((row) => !row.hasAny)
  const periodLabel = activeDate
    ? formatAppDate(`${activeDate}T12:00:00Z`, { day: '2-digit', month: 'long', year: 'numeric' })
    : 'Últimas tarefas atribuídas'
  const tools = [
    { href: '/admin/assign', title: 'Atribuir tarefa', meta: 'Conteúdo, alunos e modo.', icon: ClipboardList },
    { href: '/admin/members', title: 'Membros', meta: 'Perfis, acessos e sequências.', icon: Users },
    { href: '/admin/packs', title: 'Conteúdo', meta: 'Packs, frases e importações.', icon: Library },
    { href: '/admin/reports', title: 'Relatórios', meta: 'Retenção e precisão.', icon: BarChart3 },
  ]
  const pendingToday = todayAssignments.length - todayCompleted
  const nextKicker = todayAssignments.length > 0 ? `Hoje · ${completionRate}% concluído` : 'Hoje'
  const nextTitle = todayAssignments.length === 0
    ? 'Nenhuma tarefa marcada pra hoje.'
    : pendingToday === 0
      ? `Todas as ${todayAssignments.length} tarefas de hoje foram feitas.`
      : `${todayCompleted} de ${todayAssignments.length} tarefas feitas hoje.`

  return (
    <div className="gm gm--wide gm-admin gm-admin-overview" data-granola="admin">
      <AdminDashboardHeader todayLabel={todayLabel} />

      <div className="gc-next">
        <span className="gc-next-label">{nextKicker}</span>
        <h2>{nextTitle}</h2>
        <div className="gm-actions">
          <Link href="/admin/assign" transitionTypes={navForwardTransitionTypes} className="g-pill">Atribuir tarefa<ArrowRight size={18} aria-hidden="true" /></Link>
          <Link href="/admin/reports" transitionTypes={navForwardTransitionTypes} className="gm-link">Ver relatórios</Link>
        </div>
        <Sprout className="gc-next-leaf" strokeWidth={1} aria-hidden="true" />
      </div>

      <dl className="gm-stats gm-admin-stats" aria-label="Resumo de hoje">
        <div><dt>Conclusão hoje</dt><dd>{completionRate}<small>%</small></dd></div>
        <div><dt>Tarefas hoje</dt><dd>{todayAssignments.length > 0 ? <>{todayCompleted}<small>/{todayAssignments.length}</small></> : '—'}</dd></div>
        <div><dt>Acertos em 30 dias</dt><dd>{totalCorrect.toLocaleString('pt-BR')}</dd></div>
        <div><dt>Membros</dt><dd>{memberCount}</dd></div>
        <div><dt>Ativos hoje</dt><dd>{activeToday}</dd></div>
        <div><dt>Em progresso</dt><dd>{inProgressCount}</dd></div>
      </dl>

      <section id="desempenho" aria-labelledby="desempenho-title" className="scroll-mt-4">
        <div className="gm-section-head">
          <h2 id="desempenho-title" className="gm-h2">Como estão <em>os alunos.</em></h2>
          <span className="gm-head-meta">{periodLabel}</span>
        </div>
        <DateFilter value={activeDate ?? ''} />
        {withTasks.length > 0 ? (
          <WorkspaceList as="ol" pageSize={6} className="gm-rows gm-admin-rows">
            {withTasks.map((row, index) => {
              const total = row.totalCorrect + row.totalWrong
              const pct = total > 0 ? Math.round((row.totalCorrect / total) * 100) : null
              const progress = getCompletionPct(row.completedAssignments, row.totalAssignments) / 100
              const meta = [
                `${row.completedAssignments} de ${row.totalAssignments} tarefas`,
                pct === null ? null : `${pct}% de acerto`,
                row.bestStreak > 0 ? `sequência ${row.bestStreak}` : null,
                row.lastCompletedAt ? `última em ${formatAppDateTime(row.lastCompletedAt)}` : null,
              ].filter(Boolean).join(' · ')
              return (
                <li key={row.memberId} className="gm-row" data-state={row.allCompleted ? 'done' : undefined}>
                  <span className="gm-row-index" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                  <span className="gm-row-copy">
                    <Link href={`/admin/members/${row.memberId}`} transitionTypes={navForwardTransitionTypes} className="gm-row-cover gm-row-title">{row.username}</Link>
                    <span className="gm-row-meta">{meta}</span>
                    <span className="gm-meter gm-row-meter" role="progressbar" aria-label="Tarefas concluídas" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
                      <span style={{ transform: `scaleX(${progress})` }} />
                    </span>
                  </span>
                  <span className="gm-row-end">
                    <span className="gm-admin-state" data-done={row.allCompleted || undefined}>{row.allCompleted ? 'Finalizado' : `${row.completedAssignments}/${row.totalAssignments}`}</span>
                    <ArrowRight size={16} className="gm-row-arrow" aria-hidden="true" />
                  </span>
                </li>
              )
            })}
          </WorkspaceList>
        ) : (
          <div className="gm-empty">
            <h3 className="gm-h2">Nenhuma tarefa <em>no período.</em></h3>
            <p className="gm-note">Atribua uma tarefa ou escolha outra data para ver o desempenho.</p>
          </div>
        )}
        {withoutTasks.length > 0 ? (
          <details className="gm-fold">
            <summary>Sem tarefas no período <span className="gm-head-meta">{withoutTasks.length}</span></summary>
            <ul className="gm-admin-names">
              {withoutTasks.map((row) => (
                <li key={row.memberId}><Link href={`/admin/members/${row.memberId}`} transitionTypes={navForwardTransitionTypes} className="gm-link">{row.username}</Link></li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      {spotlight.length > 0 ? (
        <section aria-labelledby="destaques-title">
          <div className="gm-section-head">
            <h2 id="destaques-title" className="gm-h2">Quem está <em>na frente.</em></h2>
            <span className="gm-head-meta">Acertos em 30 dias</span>
          </div>
          <ol className="gm-rows">
            {spotlight.map((row, index) => {
              const total = row.correct + row.wrong
              const pct = total > 0 ? Math.round((row.correct / total) * 100) : 0
              return (
                <li key={row.memberId}>
                  <Link href={`/admin/members/${row.memberId}`} transitionTypes={navForwardTransitionTypes} className="gm-row" data-state={index === 0 ? 'current' : undefined}>
                    <span className="gm-row-index" aria-hidden="true">{index + 1}º</span>
                    <span className="gm-row-copy">
                      <span className="gm-row-title">{row.username}</span>
                      <span className="gm-row-meta">{pct}% de acerto{row.bestStreak > 0 ? ` · melhor sequência ${row.bestStreak}` : ''}</span>
                    </span>
                    <span className="gm-row-end"><span className="gm-row-score">{row.correct}</span> {row.correct === 1 ? 'acerto' : 'acertos'}</span>
                  </Link>
                </li>
              )
            })}
          </ol>
        </section>
      ) : null}

      <section aria-labelledby="atalhos-title">
        <div className="gm-section-head"><h2 id="atalhos-title" className="gm-h2">Atalhos</h2></div>
        <nav className="gc-modes gc-modes--four" aria-label="Ferramentas de gestão">
          {tools.map((tool) => (
            <Link key={tool.href} href={tool.href} transitionTypes={navForwardTransitionTypes} className="gc-mode">
              <span className="gc-mode-icon" aria-hidden="true"><tool.icon size={19} strokeWidth={1.7} /></span>
              <strong>{tool.title}</strong>
              <small>{tool.meta}</small>
              <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
          ))}
        </nav>
      </section>
    </div>
  )
}
