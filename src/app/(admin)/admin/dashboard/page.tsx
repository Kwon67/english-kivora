import { WorkspaceList } from '@/components/ui/WorkspacePagination'
import Link from 'next/link'
import { ArrowRight, BarChart3, Library, Users, Wand2 } from 'lucide-react'
import DateFilter from './DateFilter'
import AdminDashboardRealtime from './AdminDashboardRealtime'
import AdminBand from '@/features/admin/components/AdminBand'
import AdminHeader from '@/features/admin/components/AdminHeader'
import AdminScene from '@/features/admin/motion/AdminScene'
import WeekGrove from '@/features/home/components/WeekGrove'
import { adminWhen } from '@/features/admin/lib/adminWhen'
import { buildWeekBars } from '@/features/home/lib/homeSummary'
import { stagger } from '@/lib/stagger'
import { isAssignmentCompleted } from '@/features/game/lib/assignmentStatus'
import { summarizeRecentAccuracy } from '@/features/admin/lib/recentAccuracy'
import { isPlayableAssignmentGameMode } from '@/features/review/lib/reviewSchedules'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import {
  formatAppDate,
  getAppDateString,
  getAppDayStartUtcIso,
  getAppWeekday,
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

/** Said after "foi", Sunday first. */
const WEEKDAYS = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']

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

  const activity: Record<string, number> = {}
  for (const session of typedRecentSessions) {
    const day = getAppDateString(session.completed_at)
    activity[day] = (activity[day] ?? 0) + session.correct_answers + session.wrong_answers
  }
  const week = buildWeekBars(activity, today)
  const weekTotal = week.reduce((sum, day) => sum + day.count, 0)
  const busiest = week.reduce((best, day) => day.count > best.count ? day : best, week[0])

  const withTasks = memberRows.filter((row) => row.hasAny)
  const withoutTasks = memberRows.filter((row) => !row.hasAny)
  const pendingToday = todayAssignments.length - todayCompleted
  const lessons = (count: number) => `${count} ${count === 1 ? 'lição' : 'lições'}`
  const dayNote = todayAssignments.length === 0
    ? 'As lições aparecem aqui assim que alguém abrir o Kivora hoje.'
    : pendingToday === 0
      ? `${todayAssignments.length === 1 ? 'A única lição do dia foi feita' : `Todas as ${lessons(todayAssignments.length)} foram feitas`}.`
      : `${todayCompleted} de ${lessons(todayAssignments.length)} ${todayAssignments.length === 1 ? 'feita' : 'feitas'}. ${pendingToday === 1 ? 'Falta' : 'Faltam'} ${pendingToday}.`
  const topScore = spotlight[0]?.correct ?? 0
  const tools = [
    { href: '/admin/members', title: 'Membros', meta: 'Perfis, acessos e sequências', icon: Users },
    { href: '/admin/packs', title: 'Conteúdo', meta: 'Packs, frases e áudios', icon: Library },
    { href: '/admin/reports', title: 'Relatórios', meta: 'Retenção, ranking e PDF', icon: BarChart3 },
    { href: '/generate', title: 'Gerador IA', meta: 'Material novo de estudo', icon: Wand2 },
  ]

  return (
    <div className="gm gm--wide ka" data-granola="admin">
      <AdminDashboardRealtime />
      <AdminHeader area={`Visão geral · ${todayLabel}`} live title="O Kivora" mark="hoje." description="Quem estudou, quanto falta do plano do dia e quem está puxando a turma." />

      <AdminBand
        id="plano-title"
        value={todayAssignments.length > 0 ? completionRate : null}
        title={todayAssignments.length > 0 ? 'do plano' : 'Ninguém começou'}
        mark={todayAssignments.length > 0 ? 'de hoje.' : 'ainda.'}
        note={dayNote}
      >
        <Link href="/admin/reports" transitionTypes={navForwardTransitionTypes} className="g-pill">Ver relatórios<ArrowRight size={18} aria-hidden="true" /></Link>
        <Link href="/admin/members" transitionTypes={navForwardTransitionTypes} className="gm-link">Ver membros</Link>
      </AdminBand>

      <dl className="gm-stats ka-stats" aria-label="Resumo de hoje">
        <div><dt>Ativos hoje</dt><dd>{activeToday}</dd></div>
        <div><dt>Em progresso</dt><dd>{inProgressCount}</dd></div>
        <div><dt>Membros</dt><dd>{memberCount}</dd></div>
        <div><dt>Acertos em 30 dias</dt><dd>{totalCorrect.toLocaleString('pt-BR')}</dd></div>
      </dl>

      <section aria-labelledby="semana-title">
        <h2 id="semana-title" className="k-title k-title--sm">A semana <em>da turma.</em></h2>
        <p className="k-line">{weekTotal > 0
          ? `${weekTotal.toLocaleString('pt-BR')} ${weekTotal === 1 ? 'resposta' : 'respostas'} em 7 dias. ${busiest.isToday ? 'Hoje é o dia mais cheio.' : `O dia mais cheio foi ${WEEKDAYS[getAppWeekday(`${busiest.date}T15:00:00Z`)]}.`}`
          : 'Ninguém respondeu nada nos últimos 7 dias.'}</p>
        <AdminScene play="week"><WeekGrove week={week} total={weekTotal} label="A semana dos alunos" /></AdminScene>
      </section>

      <section id="desempenho" aria-labelledby="desempenho-title" className="ka-anchor">
        <h2 id="desempenho-title" className="k-title k-title--sm">Como estão <em>os alunos.</em></h2>
        <p className="k-line">{activeDate
          ? `Lições de ${formatAppDate(`${activeDate}T12:00:00Z`, { day: 'numeric', month: 'long', year: 'numeric' })}.`
          : 'As últimas lições do plano de cada um.'}</p>
        <DateFilter value={activeDate ?? ''} />
        {withTasks.length > 0 ? (
          <WorkspaceList as="ol" pageSize={6} className="gm-rows gm-rows--paper">
            {withTasks.map(row => {
              const total = row.totalCorrect + row.totalWrong
              const pct = total > 0 ? Math.round((row.totalCorrect / total) * 100) : null
              const progress = row.completedAssignments / row.totalAssignments
              const meta = [
                pct === null ? null : `${pct}% de acerto`,
                row.lastCompletedAt ? `última ${adminWhen(row.lastCompletedAt)}` : 'nenhuma lição feita',
              ].filter(Boolean).join(' · ')
              return (
                <li key={row.memberId} className="gm-row gm-row--plain">
                  <span className="gm-row-copy">
                    <Link href={`/admin/members/${row.memberId}`} transitionTypes={navForwardTransitionTypes} className="gm-row-cover gm-row-title">{row.username}</Link>
                    <span className="gm-row-meta">{meta}</span>
                    <span className="gm-meter gm-row-meter" role="progressbar" aria-label="Lições concluídas" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress * 100)}>
                      <span style={{ transform: `scaleX(${progress})` }} />
                    </span>
                  </span>
                  <span className="gm-row-end">
                    <span className="ka-figure" aria-label={`${row.completedAssignments} de ${lessons(row.totalAssignments)}`}>{row.completedAssignments}<small>/{row.totalAssignments}</small></span>
                    <ArrowRight size={16} className="gm-row-arrow" aria-hidden="true" />
                  </span>
                </li>
              )
            })}
          </WorkspaceList>
        ) : (
          <div className="gm-empty">
            <h3 className="gm-h2">Nenhuma lição <em>{activeDate ? 'nesse dia.' : 'por enquanto.'}</em></h3>
            <p className="gm-note">{activeDate ? 'Escolha outra data ou limpe o filtro.' : 'O plano de cada aluno aparece aqui quando ele abre o app.'}</p>
          </div>
        )}
        {withoutTasks.length > 0 ? (
          <details className="gm-fold ka-fold">
            <summary>Sem lições no período <span className="gm-head-meta">{withoutTasks.length}</span></summary>
            <ul className="ka-names">
              {withoutTasks.map((row) => (
                <li key={row.memberId}><Link href={`/admin/members/${row.memberId}`} transitionTypes={navForwardTransitionTypes}>{row.username}</Link></li>
              ))}
            </ul>
          </details>
        ) : null}
      </section>

      {spotlight.length > 0 ? (
        <section aria-labelledby="destaques-title">
          <h2 id="destaques-title" className="k-title k-title--sm">Quem está <em>na frente.</em></h2>
          <p className="k-line">Acertos nos últimos 30 dias.</p>
          <ol className="ka-bars">
            {spotlight.map(row => {
              const total = row.correct + row.wrong
              const pct = total > 0 ? Math.round((row.correct / total) * 100) : 0
              return (
                <li key={row.memberId} className="ka-bar">
                  <Link href={`/admin/members/${row.memberId}`} transitionTypes={navForwardTransitionTypes}>
                    <span className="ka-bar-name">{row.username}</span>
                    <span className="ka-figure">{row.correct.toLocaleString('pt-BR')}</span>
                    <span className="ka-bar-line" aria-hidden="true"><span className="ka-bar-fill" style={{ transform: `scaleX(${row.correct / topScore})` }} /></span>
                    <span className="ka-bar-meta">{pct}% de acerto{row.bestStreak > 0 ? ` · ${row.bestStreak} seguidas` : ''}</span>
                  </Link>
                </li>
              )
            })}
          </ol>
        </section>
      ) : null}

      <section aria-labelledby="atalhos-title">
        <h2 id="atalhos-title" className="k-title k-title--sm">Para <em>cuidar de tudo.</em></h2>
        <nav className="ka-tools" aria-label="Ferramentas de gestão" {...stagger({ mode: 'view', step: 60 })}>
          {tools.map(({ icon: Icon, ...tool }) => (
            <Link key={tool.href} href={tool.href} transitionTypes={navForwardTransitionTypes}>
              <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
              <span><strong>{tool.title}</strong><small>{tool.meta}</small></span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          ))}
        </nav>
      </section>
    </div>
  )
}
