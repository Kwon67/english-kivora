import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowRight, Trophy } from 'lucide-react'
import BlitzShell from '@/features/blitz/components/BlitzShell'
import { isBlitzTableReady } from '@/features/blitz/lib/blitzTable'
import {
  getUserWeeklyBlitzRank,
  getWeeklyBlitzLeaderboard,
} from '@/features/blitz/lib/weeklyBlitzLeaderboard'
import { navBackTransitionTypes } from '@/lib/navigationTransitions'
import { createClient } from '@/lib/supabase/server'
import { getAppDateString, shiftAppDate } from '@/lib/timezone'

export const dynamic = 'force-dynamic'
export const revalidate = 0

const podiumLabels = ['Campeão', 'Vice', 'Top 3']

export default async function BlitzRankingPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const weeklyStart = shiftAppDate(getAppDateString(), -7)
  const windowStartIso = `${weeklyStart}T00:00:00.000Z`

  const [leaderboard, myRank, scoresReady] = await Promise.all([
    getWeeklyBlitzLeaderboard(supabase, windowStartIso, 50),
    getUserWeeklyBlitzRank(supabase, windowStartIso, user.id),
    isBlitzTableReady(supabase),
  ])

  const averageScore = leaderboard.length
    ? Math.round(leaderboard.reduce((sum, entry) => sum + entry.score, 0) / leaderboard.length)
    : 0

  return (
    <BlitzShell>
      <div className="blitz-overview">
        {!scoresReady && (
          <p className="blitz-notice" role="status">
            Ranking temporariamente indisponível. Você ainda pode jogar.
          </p>
        )}

        <header className="g-head">
          <p className="g-sticker" data-tone="yellow"><Trophy size={13} aria-hidden="true" /> Últimos 7 dias</p>
          <h1 className="g-title">Melhores da <em>semana</em></h1>
          <p className="g-lead">Vale a melhor partida de cada jogador. O combo decide o desempate.</p>
          <div className="g-actions">
            <Link href="/blitz/play" className="g-pill" transitionTypes={navBackTransitionTypes}>
              Jogar Blitz <ArrowRight size={17} aria-hidden="true" />
            </Link>
            <Link href="/blitz" className="g-pill g-pill--ghost" transitionTypes={navBackTransitionTypes}>
              Voltar ao Blitz
            </Link>
          </div>
        </header>

        <div className="g-stage" data-tone="sky">
          <section className="blitz-weekly blitz-ranking-sheet" aria-labelledby="blitz-ranking-title">
            <div className="g-window-bar" aria-hidden="true"><i /><i /><i /><span>Ranking semanal</span><span>Top 50</span></div>
            <div className="blitz-section-heading">
              <h2 id="blitz-ranking-title">Classificação</h2>
              <p className="blitz-self-rank">
                {myRank ? `Você: #${myRank.rank} · ${myRank.score} pts` : 'Você ainda não tem posição'}
              </p>
            </div>
            <dl className="blitz-ranking-stats">
              <div><dt>Participantes</dt><dd>{leaderboard.length}</dd></div>
              <div><dt>Média de pontos</dt><dd>{averageScore}</dd></div>
            </dl>
            {leaderboard.length > 0 ? (
              <ol className="blitz-standing-list">
                {leaderboard.map((entry, index) => (
                  <li key={entry.rank} data-leader={index === 0} data-current={entry.userId === user.id} className="blitz-standing-row">
                    <span className="blitz-standing-place">{entry.rank}</span>
                    <span className="blitz-standing-name">
                      {entry.userId === user.id ? 'Você' : entry.username}
                      <small>{podiumLabels[index] ? `${podiumLabels[index]} · ` : ''}Combo {entry.maxCombo}</small>
                    </span>
                    <strong className="blitz-standing-score">{entry.score} <small>pts</small></strong>
                  </li>
                ))}
              </ol>
            ) : (
              <div className="blitz-ranking-empty">
                <span className="g-num" data-tone="yellow" aria-hidden="true"><Trophy size={18} /></span>
                <h3>{scoresReady ? 'Ranking ainda vazio' : 'Classificação indisponível'}</h3>
                <p>{scoresReady ? 'Seja o primeiro a pontuar no Blitz esta semana.' : 'Os resultados aparecerão quando o ranking voltar.'}</p>
                <Link href="/blitz/play" className="g-pill g-pill--small" transitionTypes={navBackTransitionTypes}>
                  Jogar Blitz <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            )}
          </section>
        </div>
      </div>
    </BlitzShell>
  )
}
