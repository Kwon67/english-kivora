import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import Display from '@/components/ui/Display'
import BlitzPodium from '@/features/blitz/components/BlitzPodium'
import BlitzShell from '@/features/blitz/components/BlitzShell'
import { isBlitzTableReady } from '@/features/blitz/lib/blitzTable'
import {
  getUserWeeklyBlitzRank,
  getWeeklyBlitzLeaderboard,
} from '@/features/blitz/lib/weeklyBlitzLeaderboard'
import { navBackTransitionTypes } from '@/lib/navigationTransitions'
import { createClient } from '@/lib/supabase/server'
import { getAppDateString, shiftAppDate } from '@/lib/timezone'
import { stagger } from '@/lib/stagger'

export const dynamic = 'force-dynamic'
export const revalidate = 0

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

  // With three or more players the first three stand on the podium and the list goes on from the fourth.
  const podium = leaderboard.length >= 3 ? leaderboard.slice(0, 3) : []
  const rest = leaderboard.slice(podium.length)

  const averageScore = leaderboard.length
    ? Math.round(leaderboard.reduce((sum, entry) => sum + entry.score, 0) / leaderboard.length)
    : 0

  return (
    <BlitzShell>
      <div className="blitz-overview">
        <Link href="/blitz" className="blitz-back" transitionTypes={navBackTransitionTypes}>
          <ArrowLeft size={15} aria-hidden="true" /> Blitz
        </Link>
        {!scoresReady && (
          <p className="blitz-notice" role="status">
            Ranking temporariamente indisponível. Você ainda pode jogar.
          </p>
        )}

        <header className="blitz-intro">
          <p className="blitz-eyebrow">Últimos 7 dias</p>
          <Display base="blitz-display">Melhores <em>da semana.</em></Display>
          <p className="blitz-sub">Vale a melhor partida de cada jogador. O combo decide o desempate.</p>
          <Link href="/blitz/play" className="g-pill blitz-play-cta" transitionTypes={navBackTransitionTypes}>
            Jogar Blitz <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </header>

        <dl className="blitz-stats blitz-stats--three" {...stagger({ mode: 'view', variant: 'pop', step: 70 })}>
          <div><dt>Sua posição</dt><dd>{myRank ? `#${myRank.rank}` : '—'}</dd></div>
          <div><dt>Jogadores</dt><dd>{leaderboard.length}</dd></div>
          <div><dt>Média</dt><dd>{averageScore}<small> pts</small></dd></div>
        </dl>

        <section className="blitz-weekly" aria-labelledby="blitz-ranking-title">
          <div className="blitz-section-heading">
            <h2 id="blitz-ranking-title">Classificação</h2>
          </div>
          {podium.length > 0 ? <BlitzPodium entries={podium.map((entry) => ({ rank: entry.rank, name: entry.userId === user.id ? 'Você' : entry.username, score: entry.score, combo: entry.maxCombo, isMe: entry.userId === user.id }))} /> : null}
          {rest.length > 0 ? (
            <ol className="blitz-standing-list" {...stagger({ mode: 'view', step: 45 })}>
              {rest.map((entry) => (
                <li key={entry.rank} data-current={entry.userId === user.id} className="blitz-standing-row">
                  <span className="blitz-standing-place">{entry.rank}</span>
                  <span className="blitz-standing-name">
                    {entry.userId === user.id ? 'Você' : entry.username}
                    <small>Combo {entry.maxCombo}</small>
                  </span>
                  <span className="blitz-standing-score">{entry.score}</span>
                </li>
              ))}
            </ol>
          ) : podium.length > 0 ? null : (
            <p className="blitz-list-empty">
              {scoresReady ? 'Ninguém pontuou esta semana ainda. A primeira partida já entra aqui.' : 'Os resultados aparecerão quando o ranking voltar.'}
            </p>
          )}
        </section>
      </div>
    </BlitzShell>
  )
}
