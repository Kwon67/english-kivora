import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { homeNoticeRedirect } from '@/lib/homeNotices'
import { getAssignmentDeadline, isAssignmentCompleted, parseAssignmentStatus } from '@/features/game/lib/assignmentStatus'
import { navBackTransitionTypes } from '@/lib/navigationTransitions'
import { isPlayableAssignmentGameMode } from '@/features/review/lib/reviewSchedules'
import { buildFirstRound } from '@/features/game/lib/firstRound'
import { resolveTypingDirectionForPack } from '@/features/game/lib/typingDirection'
import { createClient } from '@/lib/supabase/server'
import { isAssignmentInDailyPlan } from '@/features/study/lib/routineAssignments'
import { getAppDateString } from '@/lib/timezone'
import StudyBreadcrumb from '@/components/navigation/StudyBreadcrumb'
import GameClient from './GameClient'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import Display from '@/components/ui/Display'

export default async function PlayPage({
  params,
  searchParams,
}: {
  params: Promise<{ assignmentId: string }>
  searchParams: Promise<{ adaptive?: string }>
}) {
  const { assignmentId } = await params
  const { adaptive } = await searchParams
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  // Fetch assignment with pack info
  const { data: assignment, error: assignmentError } = await supabase
    .from('assignments')
    .select('*, packs(name, description, category, level)')
    .eq('id', assignmentId)
    .eq('user_id', user.id)
    .single()

  if (assignmentError) {
    console.error('Error fetching assignment:', assignmentError)
    redirect(homeNoticeRedirect('assignment_not_found'))
  }
  if (!assignment) redirect(homeNoticeRedirect('assignment_not_found'))

  const assignmentStatus = parseAssignmentStatus(assignment.status)

  // Saving the result refreshes this very page while the learner is still reading it. Redirecting then
  // threw them out of the result screen and greeted them with "Essa atividade já foi concluída".
  const refreshedByAction = (await headers()).has('next-action')
  if (assignmentStatus.baseStatus === 'completed' && !refreshedByAction) {
    console.log(`Assignment ${assignmentId} is already completed. Redirecting...`)
    redirect(homeNoticeRedirect('assignment_completed'))
  }

  // Fetch cards for this pack
  const { data: cards, error: cardsError } = await supabase
    .from('cards')
    .select('*')
    .eq('pack_id', assignment.pack_id)
    .order('curriculum_position', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: true })
    .order('id')

  if (cardsError) {
    console.error('Error fetching cards:', cardsError)
    redirect(homeNoticeRedirect('assignment_error'))
  }
  if (!cards || cards.length === 0) {
    return (
      <div className="gm" data-granola="play">
        <header>
          <p className="gm-eyebrow">Lição</p>
          <Display>Lição sem <em>frases.</em></Display>
          <p className="gm-sub">Ela ainda está vazia. Volte para o início: o seu plano de hoje já tem outra pronta.</p>
          <div className="gm-actions"><Link href="/home" transitionTypes={navBackTransitionTypes} className="g-pill">Voltar ao início <ArrowRight size={18} aria-hidden="true" /></Link></div>
        </header>
      </div>
    )
  }

  const adaptiveMode =
    adaptive && isPlayableAssignmentGameMode(adaptive) ? adaptive : null
  const effectiveGameMode =
    adaptiveMode && adaptiveMode !== 'typing' ? adaptiveMode : assignment.game_mode

  // Quem nunca concluiu uma lição joga a primeira rodada com os formatos misturados.
  const today = getAppDateString()
  const [{ count: finishedLessons, error: finishedError }, { data: others }] = await Promise.all([
    supabase
      .from('assignments')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .like('status', 'completed%'),
    supabase
      .from('assignments')
      .select('id, status, assigned_date, assigned_by, game_mode')
      .eq('user_id', user.id)
      .eq('assigned_date', today)
      .neq('id', assignment.id)
      .order('created_at', { ascending: true }),
  ])
  const isFirstRound = !finishedError && finishedLessons === 0
  let firstRound: ReturnType<typeof buildFirstRound<(typeof cards)[number]>> | null = null
  if (isFirstRound) {
    const { data: seenRows } = await supabase
      .from('card_reviews')
      .select('card_id')
      .eq('user_id', user.id)
      .gt('total_reviews', 0)
      .in('card_id', cards.map((card) => card.id))
    firstRound = buildFirstRound(cards, new Set((seenRows ?? []).map((row) => row.card_id)))
  }

  // Primeiro contato com o pack → digitação de compreensão; pack já encontrado → produção.
  let typingDirection: 'pt-to-en' | 'en-to-pt' = 'pt-to-en'
  if (firstRound) {
    typingDirection = 'en-to-pt'
  } else if (effectiveGameMode === 'typing') {
    const [completedBefore, inSrs] = await Promise.all([
      supabase
        .from('assignments')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('pack_id', assignment.pack_id)
        .neq('id', assignment.id)
        .like('status', 'completed%'),
      supabase
        .from('card_reviews')
        .select('card_id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .in('card_id', cards.map((card) => card.id)),
    ])
    typingDirection = resolveTypingDirectionForPack({
      completedAssignmentsBefore: completedBefore.count ?? 0,
      cardsInSpacedRepetition: inSrs.count ?? 0,
    })
  }

  // Terminou a lição: o próximo passo é outra coisa nova. No primeiro dia quem diz o próximo passo é o guia do Início.
  const nextLesson = (others ?? []).find((row) =>
    isPlayableAssignmentGameMode(row.game_mode) && !isAssignmentCompleted(row.status) && isAssignmentInDailyPlan(row, today))
  const afterLesson = isFirstRound ? null
    : nextLesson ? { href: `/play/${nextLesson.id}`, label: 'Próxima lição' } : { href: '/continuar', label: 'Continuar praticando' }

  const pack = assignment.packs as {
    name: string
    description?: string | null
    category?: string | null
    level?: string | null
  } | null
  const packName = pack?.name || 'Pack'

  return (
    /* No `space-y-*`/`pb-*` wrapper here: those set margins on the shell with higher specificity
       than its own utilities, cancelling its bottom bleed and leaving the page texture stopping
       40px short of the bottom. The breadcrumb owns its spacing instead. */
    <>
      {/* No "Jogando" crumb: it is rendered on the server so it also showed on the intro
          screen, before anything had started, and the pack name already marks the page. */}
      <StudyBreadcrumb
        items={[
          { label: 'Trilha', href: '/courses#trilha' },
          { label: packName },
        ]}
        className="mb-4 px-1"
      />
      <GameClient
        cards={firstRound?.cards ?? cards}
        gameMode={effectiveGameMode}
        modeByCard={firstRound?.modes ?? null}
        assignmentId={assignment.id}
        packName={packName}
        packDescription={pack?.description || ''}
        packCategory={pack?.category || null}
        typingDirection={typingDirection}
        afterLesson={afterLesson}
        timerConfig={{
          timeLimitMinutes: assignmentStatus.timeLimitMinutes,
          startedAt: assignmentStatus.timerStartedAt,
          deadlineAt: getAssignmentDeadline(assignmentStatus),
        }}
      />
    </>
  )
}
