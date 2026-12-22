import Display from '@/components/ui/Display'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight } from 'lucide-react'
import WorkspaceSections from '@/components/ui/WorkspaceSections'
import SwipeDeck from '@/components/scenes/SwipeDeck'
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
        <Display>Onde você <em>tropeça.</em></Display>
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

      {topProblemWords.length > 0 ? (
        <section className="k-scene k-scene--split" data-tone="peach" data-own-motion aria-labelledby="tough-title">
          <div>
            <h2 id="tough-title" className="k-scene-title">As que mais escapam</h2>
            <p className="k-scene-note">Lembre o que significa antes de virar o cartão.</p>
          </div>
          <SwipeDeck
            label="Frases que você mais errou"
            nextLabel={topProblemWords.length > 1 ? 'Próxima' : undefined}
            cards={topProblemWords.slice(0, 5).map((word) => ({
              id: word.id,
              front: <>
                <span className="k-card-top">
                  <span className="k-card-tag" data-tone="peach">{word.count} {word.count === 1 ? 'erro' : 'erros'}</span>
                  <span className="k-card-slips" aria-hidden="true">{Array.from({ length: Math.min(6, word.count) }, (_, index) => <i key={index} />)}</span>
                </span>
                <p className="k-card-title" lang="en">{word.en}</p>
              </>,
              back: <>
                <p className="k-card-title k-card-title--top">{word.pt}</p>
                <p className="k-card-copy" lang="en">{word.en}</p>
                <span className="k-card-foot"><Link href={`/review?source=problem&cards=${word.id}`} transitionTypes={navForwardTransitionTypes} prefetch={false} className="g-pill g-pill--small" aria-label={`Praticar: ${word.en}`}>Praticar<ArrowRight size={16} aria-hidden="true" /></Link></span>
              </>,
            }))}
          />
        </section>
      ) : null}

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
                {almostMastered.map(review => (
                  <li key={review.card_id} className="gm-row gm-row--static gm-row--plain">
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
