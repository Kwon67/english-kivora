import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import WorkspaceSections from '@/components/ui/WorkspaceSections'
import ProblemWordsList from '@/features/review/components/ProblemWordsList'
import { createClient } from '@/lib/supabase/server'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'
import { formatAppDateTime, getAppDayStartUtcIso, getAppDateString, shiftAppDate } from '@/lib/timezone'
import { getProblemWordSeverity } from '@/features/review/lib/problemWordsUi'
import LeechSection from './LeechSection'
import { getLeechCards } from '@/features/review/lib/leechCards'

export const dynamic = 'force-dynamic'
export const revalidate = 0

type ProblemSession = {
  completed_at: string
  session_errors: Array<{
    id: string
    created_at: string
    card_id: string | null
    cards: {
      english_phrase: string
      portuguese_translation: string
      audio_url?: string | null
    } | null
  }>
}

type ReviewCard = {
  card_id: string
  repetitions: number
  quality: number
  next_review_date: string
  cards: {
    english_phrase: string
    portuguese_translation: string
  } | null
}

export default async function ProblemWordsPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) redirect('/login')

  const since = shiftAppDate(getAppDateString(), -30)

  const [leechCards, [sessionsResult, reviewsResult]] = await Promise.all([
    getLeechCards(supabase as unknown as Parameters<typeof getLeechCards>[0], user.id),
    Promise.all([
    supabase
      .from('game_sessions')
      .select('completed_at,session_errors(id,created_at,card_id,cards(english_phrase,portuguese_translation,audio_url))')
      .eq('user_id', user.id)
      .gte('completed_at', getAppDayStartUtcIso(since))
      .order('completed_at', { ascending: false })
      .limit(40),
    supabase
      .from('card_reviews')
      .select('card_id,repetitions,quality,next_review_date,cards(english_phrase,portuguese_translation)')
      .eq('user_id', user.id)
      .order('next_review_date', { ascending: true })
      .limit(80),
    ]),
  ])

  const sessions = (sessionsResult.data as unknown as ProblemSession[] | null) || []
  const reviews = (reviewsResult.data as unknown as ReviewCard[] | null) || []

  const problemMap = new Map<
    string,
    { id: string; en: string; pt: string; count: number; lastSeen: string }
  >()

  for (const session of sessions) {
    for (const error of session.session_errors || []) {
      if (!error.card_id || !error.cards) continue
      const existing = problemMap.get(error.card_id) || {
        id: error.card_id,
        en: error.cards.english_phrase,
        pt: error.cards.portuguese_translation,
        count: 0,
        lastSeen: error.created_at,
      }
      existing.count += 1
      if (new Date(error.created_at).getTime() > new Date(existing.lastSeen).getTime()) {
        existing.lastSeen = error.created_at
      }
      problemMap.set(error.card_id, existing)
    }
  }

  const topProblemWords = [...problemMap.values()].sort((a, b) => b.count - a.count).slice(0, 8)
  const criticalCount = topProblemWords.filter((word) => getProblemWordSeverity(word.count) === 'CRÍTICO').length
  const mediumCount = topProblemWords.filter((word) => getProblemWordSeverity(word.count) === 'MÉDIO').length
  const almostMastered = reviews
    .filter((review) => review.cards && review.repetitions >= 2 && review.quality >= 3)
    .slice(0, 4)

  const criticalIds = topProblemWords
    .filter((word) => getProblemWordSeverity(word.count) === 'CRÍTICO')
    .map((word) => word.id)
  const practiceHref = criticalIds.length ? `/review?source=problem&cards=${criticalIds.join(',')}` : '/review'

  return (
    <div className="gm gm-problems" data-granola="problems">
      <header>
        <p className="gm-eyebrow">Dificuldades · últimos 30 dias</p>
        <h1 className="gm-display">Onde você <em>tropeça.</em></h1>
        <p className="gm-sub">
          Os termos que você mais errou nas sessões recentes, do mais frequente ao mais raro. Pratique cada um até sair da lista.
        </p>
        <div className="gm-actions">
          <Link href={practiceHref} transitionTypes={navForwardTransitionTypes} className="g-pill">
            {criticalIds.length ? 'Praticar os críticos' : 'Revisão geral'}
            <ArrowRight size={17} aria-hidden />
          </Link>
          <a href="#termos" className="gm-link">Ver termos</a>
        </div>
      </header>

      <dl className="gm-stats gm-stats--four" aria-label="Resumo das dificuldades">
        <div><dt>Em foco</dt><dd>{topProblemWords.length}</dd></div>
        <div><dt>Críticos</dt><dd>{criticalCount}</dd></div>
        <div><dt>Médios</dt><dd>{mediumCount}</dd></div>
        <div><dt>Quase lá</dt><dd>{almostMastered.length}</dd></div>
      </dl>

      <WorkspaceSections label="Organização das dificuldades" tabs={[
        { id: 'recovery', label: 'Recuperar', description: 'Frases que pedem outra abordagem.', icon: 'book' },
        { id: 'terms', label: 'Erros recentes', description: 'Termos para praticar agora.', icon: 'target', anchors: ['termos'] },
        { id: 'consolidate', label: 'Consolidar', description: 'O que está quase dominado.', icon: 'medal' },
      ]} defaultValue="terms">
        <div>
          {leechCards.length ? (
            <LeechSection cards={leechCards} />
          ) : (
            <div className="gm-empty">
              <h3 className="gm-h2">Nada <em>travado.</em></h3>
              <p className="gm-note">Nenhuma frase com dificuldade persistente.</p>
            </div>
          )}
        </div>

        <section id="termos" aria-labelledby="problem-terms-title">
          <h2 id="problem-terms-title" className="gm-h2">Pratique onde <em>você erra.</em></h2>
          <p className="gm-note">Ordenados por frequência de erro nos últimos 30 dias. O número à esquerda é quantas vezes errou.</p>
          <ProblemWordsList
            words={topProblemWords.map((word) => ({
              ...word,
              lastSeenLabel: formatAppDateTime(word.lastSeen),
            }))}
          />
        </section>

        <div>
          {almostMastered.length > 0 ? (
            <section aria-labelledby="problem-consolidate-title">
              <h2 id="problem-consolidate-title" className="gm-h2">Consolidação <em>leve.</em></h2>
              <p className="gm-note">Termos com boa retenção. Uma revisão rápida pode fixá-los de vez.</p>
              <ol className="gm-rows gm-problem-rows">
                {almostMastered.map((review, index) => (
                  <li key={review.card_id} className="gm-row gm-row--static">
                    <span className="gm-row-index">{String(index + 1).padStart(2, '0')}</span>
                    <span className="gm-row-copy">
                      <span lang="en" className="gm-row-title">{review.cards?.english_phrase}</span>
                      <span className="gm-row-meta">{review.cards?.portuguese_translation}</span>
                    </span>
                    <span className="gm-row-end gm-row-end--stack">
                      <small>Próxima revisão</small>
                      {formatAppDateTime(review.next_review_date)}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          ) : (
            <div className="gm-empty">
              <h3 className="gm-h2">Ainda <em>nada aqui.</em></h3>
              <p className="gm-note">Ainda não há termos nesta etapa de consolidação.</p>
            </div>
          )}
        </div>
      </WorkspaceSections>
    </div>
  )
}
