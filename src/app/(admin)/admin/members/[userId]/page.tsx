import { notFound, redirect } from 'next/navigation'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { formatAppDateTime, getAppDateString, getAppDayStartUtcIso, shiftAppDate } from '@/lib/timezone'
import AdminSectionHeader from '@/features/admin/components/AdminSectionHeader'
import WorkspaceSections from '@/components/ui/WorkspaceSections'
import { WorkspaceList } from '@/components/ui/WorkspacePagination'
import StudyQualityHeatmap from '@/features/study/components/StudyQualityHeatmap'
import { loadStudyEvidence } from '@/features/study/lib/studyEvidence'
import { aggregateStudyDays, recentSkillSignals, SKILL_LABELS } from '@/features/study/lib/studyQuality'
import { getLearnerCefrProfile } from '@/features/cefr/lib/learnerLevel'
import SessionErrorsViewer, { type SessionErrorLog } from '@/features/game/components/SessionErrorsViewer'
import DeleteMemberButton from '../../dashboard/DeleteMemberButton'
import LevelSelector from './LevelSelector'
import { BookOpen, Ear, Layers, Mic, PenLine } from 'lucide-react'
import TopicMark from '@/components/ui/TopicMark'
import { topicIcon } from '@/lib/topicIcon'

/** Cada habilidade mostra o ícone do que ela treina. */
const SKILL_ICONS: Record<string, typeof BookOpen> = { vocabulary: Layers, reading: BookOpen, writing: PenLine, listening: Ear, speaking: Mic }

export const dynamic = 'force-dynamic'
export const revalidate = 0
const MODES: Record<string, string> = { multiple_choice:'Leitura', typing:'Escrita', matching:'Vocabulário', listening:'Escuta', speaking:'Fala', flashcard:'Flashcard' }
type Session = { id:string; completed_at:string; correct_answers:number; wrong_answers:number; max_streak:number; assignments:{ game_mode:string; packs:{name:string}|null }|null; session_errors:SessionErrorLog[] }
export default async function MemberHistoryPage({ params }: { params:Promise<{userId:string}> }) {
  const {userId} = await params
  const supabase = await createClient()
  const {data:{user}} = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const {data:viewer} = await supabase.from('profiles').select('role').eq('id',user.id).single()
  if (viewer?.role !== 'admin') redirect('/home')
  if (!/^[0-9a-f-]{36}$/i.test(userId)) notFound()
  const db = createAdminClient()
  if (!db) throw new Error('A consulta administrativa está temporariamente indisponível.')
  const {data:member,error} = await db.from('profiles').select('id,username,email,role,created_at,last_seen_at').eq('id',userId).maybeSingle()
  if (error) throw new Error('Não foi possível carregar o membro.')
  if (!member) notFound()
  const today = getAppDateString(), since = shiftAppDate(today,-364)
  const [auth,profile,evidence,sessionsResult,jobResult] = await Promise.all([
    db.auth.admin.getUserById(userId),
    getLearnerCefrProfile(db as unknown as SupabaseClient,userId),
    loadStudyEvidence(db as unknown as SupabaseClient,userId,getAppDayStartUtcIso(since)),
    db.from('game_sessions').select('id,completed_at,correct_answers,wrong_answers,max_streak,assignments(game_mode,packs(name)),session_errors(*,cards(english_phrase,portuguese_translation,audio_url))').eq('user_id',userId).order('completed_at',{ascending:false}).limit(100),
    (db as unknown as SupabaseClient).from('personal_learning_jobs').select('plan_date,status,plan').eq('user_id',userId).order('plan_date',{ascending:false}).limit(1).maybeSingle(),
  ])
  if (sessionsResult.error || jobResult.error) throw new Error('Não foi possível carregar o acompanhamento do membro.')
  const sessions = ((sessionsResult.data ?? []) as unknown as Session[]).map((session) => ({ ...session, wrong_answers: Math.max(session.wrong_answers, session.session_errors?.length ?? 0) }))
  const signals = recentSkillSignals(evidence,today)
  const job = jobResult.data as {plan_date:string;status:string;plan:{reasons?:string[];assignmentModes?:string[]}|null}|null
  const username = member.username || 'Membro'
  const [local,domain] = (member.email || '').split('@')
  const maskedEmail = domain ? `${local.slice(0,2)}***@${domain}` : 'E-mail indisponível'
  async function updateLevelAction(data:FormData) {
    'use server'
    const {updateMemberLevel} = await import('@/app/actions')
    const code=String(data.get('level') ?? '')
    const names:Record<string,string>={A1:'Iniciante',A2:'Básico',B1:'Intermediário',B2:'Intermediário superior',C1:'Avançado',C2:'Proficiente'}
    return updateMemberLevel(userId,code,names[code] ?? '')
  }
  const totals = sessions.reduce((sum, session) => ({ correct: sum.correct + session.correct_answers, wrong: sum.wrong + session.wrong_answers }), { correct: 0, wrong: 0 })
  const accuracy = totals.correct + totals.wrong ? Math.round((totals.correct * 100) / (totals.correct + totals.wrong)) : null
  const bestStreak = sessions.reduce((best, session) => Math.max(best, session.max_streak), 0)
  const planStatus: Record<string, string> = { ready: 'Pronto', queued: 'Na fila', generating: 'Preparando conteúdo', audio: 'Preparando áudio', failed: 'Nova tentativa pendente', deferred: 'Consolidar revisões' }
  const lastSignIn = auth.error ? 'Consulta indisponível' : auth.data.user?.last_sign_in_at ? formatAppDateTime(auth.data.user.last_sign_in_at) : 'Sem registro'

  return <div className="gm gm--wide gm-admin gm-admin-member" data-granola="admin">
    <AdminSectionHeader
      breadcrumb={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Membros', href: '/admin/members' }, { label: username }]}
      accentLabel={member.role === 'admin' ? 'Administrador' : 'Aluno'} title="" emphasis={username}
      description="Acompanhe o estudo, a rotina automática e a conta em um só lugar."
    />
    <dl className="gm-stats gm-stats--four" aria-label={`Resumo de ${username}`}>
      <div><dt>Nível</dt><dd>{profile.level ?? '—'}{profile.level ? null : <small> em avaliação</small>}</dd></div>
      <div><dt>Partidas</dt><dd>{sessions.length}</dd></div>
      <div><dt>Precisão</dt><dd>{accuracy === null ? '—' : <>{accuracy}<small>%</small></>}</dd></div>
      <div><dt>Melhor sequência</dt><dd>{bestStreak}</dd></div>
    </dl>
    <WorkspaceSections label="Acompanhamento do membro" tabs={[
      {id:'quality',label:'Qualidade',description:'Resultados por dia nos últimos 12 meses.',icon:'calendar'},
      {id:'routine',label:'Rotina',description:'Foco e evolução da rotina automática.',icon:'target'},
      {id:'sessions',label:'Sessões',description:'Até 100 partidas mais recentes.',icon:'list',anchors:['sessoes']},
      {id:'account',label:'Conta',description:'Dados de acesso e gestão.',icon:'settings'},
    ]}>
      <StudyQualityHeatmap days={aggregateStudyDays(evidence)} today={today} since={since} />
      <section aria-labelledby="routine-title" className="gm-admin-stack">
        <h2 id="routine-title" className="gm-h2">Rotina <em>adaptativa.</em></h2>
        <p className="gm-note">As respostas dos últimos 14 dias orientam o foco. A última semana tem mais peso. Com pelo menos 6 respostas ponderadas e acerto abaixo de 80%, a habilidade recebe prioridade; as demais continuam na rotação. Autoavaliações não definem dificuldades.</p>
        {signals.length ? (
          <ol className="gm-rows">
            {signals.map(signal => {
              const pct = Math.round(signal.correct * 100 / signal.total)
              const state = signal.total < 6 ? 'Amostra inicial' : signal.correct / signal.total < .8 ? 'Prioridade de reforço' : 'Manutenção'
              return <li key={signal.skill} className="gm-row gm-row--static" data-state={state === 'Prioridade de reforço' ? 'current' : undefined}>
                <TopicMark icon={SKILL_ICONS[signal.skill] ?? BookOpen} />
                <span className="gm-row-copy">
                  <span className="gm-row-title">{SKILL_LABELS[signal.skill]}</span>
                  <span className="gm-row-meta">{signal.total.toLocaleString('pt-BR')} respostas ponderadas · {state}</span>
                  <span className="gm-meter gm-row-meter" aria-hidden="true"><span style={{ transform: `scaleX(${pct / 100})` }} /></span>
                </span>
                <span className="gm-row-end"><span className="gm-row-score">{pct}</span>%</span>
              </li>
            })}
          </ol>
        ) : <div className="gm-empty"><p className="gm-note">Ainda não há respostas suficientes para personalizar por habilidade. A rotina começa equilibrada.</p></div>}
        <details className="gm-fold" open>
          <summary>Último planejamento</summary>
          {job ? <>
            <p>{formatAppDateTime(`${job.plan_date}T12:00:00Z`, { day: '2-digit', month: 'long', year: 'numeric' })} · {planStatus[job.status] || 'Em preparação'}</p>
            {job.plan?.reasons?.length ? <ul className="gm-admin-bullets">{job.plan.reasons.map(reason => <li key={reason}>{reason}</li>)}</ul> : null}
            {job.plan?.assignmentModes ? <p>Atividades: {job.plan.assignmentModes.map(m => MODES[m] ?? m).join(' · ')}.</p> : null}
          </> : <p>O planejamento é preparado automaticamente ao abrir o espaço de estudo e pela rotina diária. O catálogo é usado quando a geração personalizada não está disponível.</p>}
        </details>
      </section>
      <section id="sessoes" aria-labelledby="sessions-title" className="gm-admin-stack">
        <h2 id="sessions-title" className="gm-h2">Sessões de <em>estudo.</em></h2>
        <p className="gm-note">O mapa de qualidade consulta todos os registros dos últimos 365 dias, incluindo revisões.</p>
        {sessions.length ? (
          <WorkspaceList as="ol" pageSize={6} className="gm-rows">
            {sessions.map(session => {
              const total = session.correct_answers + session.wrong_answers
              return <li key={session.id} className="gm-row gm-row--static gm-admin-session">
                <TopicMark icon={topicIcon(session.assignments?.packs?.name)} />
                <span className="gm-row-copy">
                  <span className="gm-row-title">{session.assignments?.packs?.name ?? 'Revisão'}</span>
                  <span className="gm-row-meta">{MODES[session.assignments?.game_mode ?? ''] ?? 'Prática'} · {formatAppDateTime(session.completed_at)} · {session.correct_answers} acertos, {session.wrong_answers} erros · sequência {session.max_streak}</span>
                </span>
                <span className="gm-row-end">{total ? <><span className="gm-row-score">{Math.round(session.correct_answers * 100 / total)}</span>%</> : '—'}</span>
                {session.session_errors?.length > 0 ? <div className="gm-admin-session-errors"><SessionErrorsViewer errors={session.session_errors} /></div> : null}
              </li>
            })}
          </WorkspaceList>
        ) : <div className="gm-empty"><p className="gm-note">Nenhuma partida registrada.</p></div>}
      </section>
      <section aria-labelledby="account-title" className="gm-admin-stack">
        <h2 id="account-title" className="gm-h2">Conta e <em>acesso.</em></h2>
        <dl className="gm-admin-facts">
          <div><dt>E-mail protegido</dt><dd>{maskedEmail}</dd></div>
          <div><dt>Perfil</dt><dd>{member.role === 'admin' ? 'Administrador' : 'Membro'}</dd></div>
          <div><dt>Último login</dt><dd>{lastSignIn}</dd></div>
          <div><dt>Última atividade</dt><dd>{member.last_seen_at ? formatAppDateTime(member.last_seen_at) : 'Sem registro'}</dd></div>
        </dl>
        <LevelSelector englishLevel={profile.level ?? 'A1'} action={updateLevelAction} />
        {member.role !== 'admin' ? (
          <details className="gm-fold">
            <summary>Remover conta</summary>
            <p>Os dados e as lições do membro serão apagados. Esta ação não pode ser desfeita.</p>
            <div><DeleteMemberButton userId={userId} username={username} /></div>
          </details>
        ) : null}
      </section>
    </WorkspaceSections>
  </div>
}
