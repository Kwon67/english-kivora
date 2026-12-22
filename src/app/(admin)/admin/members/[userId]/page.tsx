import { notFound, redirect } from 'next/navigation'
import { createAdminClient, createClient } from '@/lib/supabase/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { formatAppDate, getAppDateString, getAppDayStartUtcIso, shiftAppDate } from '@/lib/timezone'
import '@/app/(dashboard)/history/history.css'
import '@/features/home/components/week-grove.css'
import AdminHeader from '@/features/admin/components/AdminHeader'
import { adminWhen } from '@/features/admin/lib/adminWhen'
import AdminScene from '@/features/admin/motion/AdminScene'
import { TenLeaves } from '@/features/home/components/WeekGrove'
import AccuracyBranch from '@/features/review/components/AccuracyBranch'
import WorkspaceSections from '@/components/ui/WorkspaceSections'
import { WorkspaceList } from '@/components/ui/WorkspacePagination'
import StudyQualityHeatmap from '@/features/study/components/StudyQualityHeatmap'
import { loadStudyEvidence } from '@/features/study/lib/studyEvidence'
import { aggregateStudyDays, recentSkillSignals, SKILL_LABELS } from '@/features/study/lib/studyQuality'
import { getLearnerCefrProfile } from '@/features/cefr/lib/learnerLevel'
import SessionErrorsViewer, { type SessionErrorLog } from '@/features/game/components/SessionErrorsViewer'
import DeleteMemberButton from '../../dashboard/DeleteMemberButton'
import LevelSelector from './LevelSelector'
import { Sprout } from 'lucide-react'
import TopicMark from '@/components/ui/TopicMark'
import { topicIcon } from '@/lib/topicIcon'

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
  const lastSignIn = auth.error ? 'consulta indisponível' : auth.data.user?.last_sign_in_at ? adminWhen(auth.data.user.last_sign_in_at) : 'sem registro'

  const answered = totals.correct + totals.wrong
  const branch = [...sessions].reverse()
    .filter((session) => session.correct_answers + session.wrong_answers > 0)
    .map((session) => ({
      date: formatAppDate(session.completed_at, { day: '2-digit', month: '2-digit' }),
      accuracy: Math.round(session.correct_answers * 100 / (session.correct_answers + session.wrong_answers)),
      pack: session.assignments?.packs?.name ?? 'Revisão',
    }))

  return <div className="gm gm--wide gm-history ka" data-granola="admin">
    <AdminHeader
      area={`${member.role === 'admin' ? 'Admin' : 'Aluno'} · desde ${formatAppDate(member.created_at, { day: 'numeric', month: 'long', year: 'numeric' })}`}
      back={{ href: '/admin/members', label: 'Membros' }} mark={username} compact
      description={member.last_seen_at ? `Esteve por aqui ${adminWhen(member.last_seen_at)}.` : 'Ainda não entrou no Kivora.'}
    />
    <dl className="gm-stats ka-stats" aria-label={`Resumo de ${username}`}>
      <div><dt>Nível</dt><dd>{profile.level ?? '—'}{profile.level ? null : <small> em avaliação</small>}</dd></div>
      <div><dt>Partidas</dt><dd>{sessions.length}</dd></div>
      <div><dt>Acerto</dt><dd>{accuracy === null ? '—' : <>{accuracy}<small>%</small></>}</dd></div>
      <div><dt>Melhor sequência</dt><dd>{bestStreak}</dd></div>
    </dl>
    <WorkspaceSections label="Acompanhamento do membro" tabs={[
      {id:'quality',label:'Qualidade',description:'',icon:'calendar'},
      {id:'routine',label:'Rotina',description:'',icon:'target'},
      {id:'sessions',label:'Sessões',description:'',icon:'list',anchors:['sessoes']},
      {id:'account',label:'Conta',description:'',icon:'settings'},
    ]}>
      <StudyQualityHeatmap days={aggregateStudyDays(evidence)} today={today} since={since} />

      <div className="ka-stack">
        <section aria-labelledby="routine-title">
          <h2 id="routine-title" className="k-title k-title--sm">O que o Kivora <em>vê nele.</em></h2>
          <p className="k-line">As respostas dos últimos 14 dias, por habilidade. A que está abaixo de 80% ganha prioridade no plano.</p>
          {signals.length ? (
            <AdminScene play="leaves"><ol className="gm-skill-bars">
              {signals.map(signal => {
                const pct = Math.round(signal.correct * 100 / signal.total)
                const state = signal.total < 6 ? 'poucas respostas ainda' : signal.correct / signal.total < .8 ? 'em reforço' : 'indo bem'
                return <li key={signal.skill}>
                  <div><span>{SKILL_LABELS[signal.skill]} <small>{state}</small></span><strong>{pct}%</strong></div>
                  <TenLeaves filled={Math.round(pct / 10)} />
                </li>
              })}
            </ol></AdminScene>
          ) : <div className="gm-empty"><p className="gm-note">Ainda não há respostas suficientes para personalizar. A rotina começa equilibrada entre as habilidades.</p></div>}
          <details className="gm-fold ka-fold">
            <summary>Como o plano escolhe</summary>
            <p>A última semana tem mais peso que a anterior. Uma habilidade vira prioridade com pelo menos 6 respostas ponderadas e acerto abaixo de 80%; as demais continuam na rotação. Autoavaliações não definem dificuldades.</p>
          </details>
        </section>
        <section aria-labelledby="plan-title">
          <h2 id="plan-title" className="k-title k-title--sm">O último <em>plano.</em></h2>
          {job ? <>
            <p className="k-line">{formatAppDate(`${job.plan_date}T12:00:00Z`, { day: 'numeric', month: 'long' })} · {(planStatus[job.status] || 'Em preparação').toLowerCase()}.</p>
            {job.plan?.reasons?.length ? <ul className="ka-reasons">{job.plan.reasons.map(reason => <li key={reason}><Sprout size={18} strokeWidth={1.75} aria-hidden="true" />{reason}</li>)}</ul> : null}
            {job.plan?.assignmentModes?.length ? <p className="k-line">Atividades: {[...new Set(job.plan.assignmentModes.map(m => (MODES[m] ?? m).toLowerCase()))].join(', ')}.</p> : null}
          </> : <p className="k-line">O plano é preparado sozinho quando o aluno abre o app e também pela rotina diária. Sem geração personalizada, entram as lições do catálogo.</p>}
        </section>
      </div>

      <section id="sessoes" aria-labelledby={accuracy === null ? 'sessions-title' : 'accuracy-title'} className="ka-stack">
        {accuracy === null ? null : (
          <AccuracyBranch accuracy={accuracy} sessions={branch} note={`${totals.correct} ${totals.correct === 1 ? 'acerto' : 'acertos'} em ${answered} ${answered === 1 ? 'resposta' : 'respostas'} nas partidas mais recentes.`} />
        )}
        <div>
          <h2 id="sessions-title" className="k-title k-title--sm">Cada <em>partida.</em></h2>
          <p className="k-line">{sessions.length ? `As ${sessions.length === 100 ? '100 mais recentes' : 'últimas'}, com os erros de cada uma.` : 'Nenhuma partida registrada ainda.'}</p>
          {sessions.length ? (
            <WorkspaceList as="ol" pageSize={6} className="gm-rows gm-rows--paper">
              {sessions.map(session => {
                const total = session.correct_answers + session.wrong_answers
                return <li key={session.id} className="gm-row gm-row--static ka-session">
                  <TopicMark icon={topicIcon(session.assignments?.packs?.name)} />
                  <span className="gm-row-copy">
                    <span className="gm-row-title">{session.assignments?.packs?.name ?? 'Revisão'}</span>
                    <span className="gm-row-meta">{MODES[session.assignments?.game_mode ?? ''] ?? 'Prática'} · {adminWhen(session.completed_at)}</span>
                    <span className="gm-row-meta">{session.correct_answers} {session.correct_answers === 1 ? 'acerto' : 'acertos'}, {session.wrong_answers} {session.wrong_answers === 1 ? 'erro' : 'erros'} · {session.max_streak} seguidas</span>
                  </span>
                  <span className="gm-row-end"><span className="ka-figure">{total ? <>{Math.round(session.correct_answers * 100 / total)}<small>%</small></> : '—'}</span></span>
                  {session.session_errors?.length > 0 ? <div className="ka-session-errors"><SessionErrorsViewer errors={session.session_errors} defaultOpen={false} /></div> : null}
                </li>
              })}
            </WorkspaceList>
          ) : null}
        </div>
      </section>

      <div className="ka-stack">
        <section aria-labelledby="account-title">
          <h2 id="account-title" className="k-title k-title--sm">Conta e <em>acesso.</em></h2>
          <dl className="ka-facts">
            <div><dt>E-mail protegido</dt><dd>{maskedEmail}</dd></div>
            <div><dt>Perfil</dt><dd>{member.role === 'admin' ? 'Administrador' : 'Aluno'}</dd></div>
            <div><dt>Último login</dt><dd>{lastSignIn}</dd></div>
            <div><dt>Última atividade</dt><dd>{member.last_seen_at ? adminWhen(member.last_seen_at) : 'sem registro'}</dd></div>
          </dl>
        </section>
        <LevelSelector englishLevel={profile.level ?? 'A1'} action={updateLevelAction} />
        {member.role !== 'admin' ? (
          <section aria-labelledby="remove-title" className="ka-farewell">
            <h2 id="remove-title" className="k-title k-title--sm">Remover <em>a conta.</em></h2>
            <p className="k-line">Os dados e as lições de {username} serão apagados. Não dá para desfazer.</p>
            <div className="gm-actions"><DeleteMemberButton userId={userId} username={username} /></div>
          </section>
        ) : null}
      </div>
    </WorkspaceSections>
  </div>
}
