'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'
import type { BlitzLeaderboardEntry } from '@/features/blitz/lib/weeklyBlitzLeaderboard'
import { blitzModeOption } from '@/features/blitz/lib/blitzUi'
import { getCefrLevelLabel, type LearnerCefrLevel } from '@/features/cefr/lib/cefrLevels'
import { blitzLevelsInScope } from '@/features/blitz/lib/blitzLevelScope'
import { PRO_PLAN } from '@/features/billing/lib/proPlan'
import { stagger } from '@/lib/stagger'
import Display from '@/components/ui/Display'
import ComboLadder from './ComboLadder'

interface BlitzLandingProps {
  personalBest: number
  bestCombo: number
  leaderboard: BlitzLeaderboardEntry[]
  scoresReady?: boolean
  userLevel?: LearnerCefrLevel | null
  aiRateLimited?: boolean
  aiRetryAfterSeconds?: number
  /** Decided on the server. It only changes what the screen offers; the AI pack itself is refused on the server too. */
  isPro?: boolean
}

function formatCountdown(seconds: number): string {
  if (seconds <= 0) return '0s'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h}h ${m}m`
  if (m > 0) return `${m}m ${s}s`
  return `${s}s`
}

export default function BlitzLanding({
  personalBest,
  bestCombo,
  leaderboard,
  scoresReady = true,
  userLevel = null,
  aiRateLimited = false,
  aiRetryAfterSeconds = 0,
  isPro = false,
}: BlitzLandingProps) {
  const [selectedMode, setSelectedMode] = useState<'standard' | 'ai'>('standard')
  // Nenhum dos dois modos pergunta dificuldade: os dois usam o nível do usuário como teto. Sem
  // dizer isso na tela, a partida parece só "faltar conteúdo" quando na verdade está respeitando
  // o nível — e no modo IA a pessoa não teria como saber por que o conteúdo mudou.
  const faixaDoUsuario = blitzLevelsInScope(userLevel)
  const teto = faixaDoUsuario[faixaDoUsuario.length - 1]
  const faixaLabel = faixaDoUsuario.length > 1 ? `${faixaDoUsuario[0]}–${teto}` : teto
  const [secondsLeft, setSecondsLeft] = useState(aiRetryAfterSeconds)
  const isAiMode = selectedMode === 'ai'
  const isLimited = aiRateLimited && secondsLeft > 0
  const aiLocked = isAiMode && !isPro
  const playHref = aiLocked ? '/pro' : isAiMode ? '/blitz/play?mode=ai' : '/blitz/play'

  useEffect(() => {
    if (!aiRateLimited || aiRetryAfterSeconds <= 0) return
    setSecondsLeft(aiRetryAfterSeconds)

    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval)
          return 0
        }
        return prev - 1
      })
    }, 1000)

    return () => clearInterval(interval)
  }, [aiRateLimited, aiRetryAfterSeconds])

  return (
    <div className="blitz-overview">
      {!scoresReady && (
        <p className="blitz-notice" role="status">
          Ranking e recordes temporariamente indisponíveis. Você ainda pode jogar.
        </p>
      )}

      <header className="blitz-intro">
        <p className="blitz-eyebrow">Blitz · Faixa {faixaLabel}</p>
        <Display base="blitz-display" id="blitz-entry-title">Rodadas rápidas <em>de inglês.</em></Display>
        <p className="blitz-sub">Três vidas, combos até 5x e frases no seu nível.</p>
      </header>

      <section className="blitz-setup" aria-label="Configurar partida">
        <div className="blitz-entry-modes" role="group" aria-label="Modo de jogo do Blitz">
          <button type="button" onClick={() => setSelectedMode('standard')} className={blitzModeOption(!isAiMode)} aria-pressed={!isAiMode}>
            Padrão
          </button>
          <button type="button" onClick={() => setSelectedMode('ai')} className={blitzModeOption(isAiMode)} aria-pressed={isAiMode}>
            Com IA{isPro ? null : <span className="blitz-pro-tag">Pro</span>}
          </button>
        </div>
        <div className="blitz-entry-mode-detail" aria-live="polite">
          {aiLocked ? (
            <p data-testid="blitz-ai-pro">Frases inéditas criadas na hora para o seu nível. O Blitz com IA faz parte do Pro, por {PRO_PLAN.priceLabel} {PRO_PLAN.periodLabel}.</p>
          ) : isAiMode ? (
            <p data-testid="blitz-ai-level-scope">Frases inéditas na faixa {faixaLabel}, com foco no seu nível, {teto} ({getCefrLevelLabel(teto)}). No fim, você salva ou descarta o pack.</p>
          ) : (
            <p>Desafios em modos mistos: tradução, escrita, pares, escuta e fala.</p>
          )}
        </div>

        {isAiMode && isPro && isLimited && (
          <p className="blitz-notice" role="status">
            Limite diário de 10 gerações atingido. Novas gerações em <span className="tabular-nums">{formatCountdown(secondsLeft)}</span>.
          </p>
        )}

        <ComboLadder />

        <Link href={playHref} data-testid="blitz-play-link" className="g-pill blitz-play-cta" transitionTypes={navForwardTransitionTypes}>
          {aiLocked ? 'Conhecer o Pro' : isAiMode ? `Jogar com IA (${teto})` : 'Começar partida'}
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </section>

      <dl className="blitz-stats" {...stagger({ mode: 'view', variant: 'pop', step: 70 })}>
        <div><dt>Recorde</dt><dd>{personalBest}<small> pts</small></dd></div>
        <div><dt>Melhor combo</dt><dd>{bestCombo}<small>x</small></dd></div>
      </dl>

      <section className="blitz-weekly" aria-labelledby="blitz-weekly-title">
        <div className="blitz-section-heading">
          <h2 id="blitz-weekly-title">Top da semana</h2>
          <Link href="/blitz/ranking" className="blitz-text-link" transitionTypes={navForwardTransitionTypes}>
            Ver ranking
          </Link>
        </div>
        {leaderboard.length === 0 ? (
          <p className="blitz-list-empty">{scoresReady ? 'Ninguém pontuou esta semana ainda.' : 'A classificação aparecerá quando o ranking voltar.'}</p>
        ) : (
          <ol className="blitz-standing-list" {...stagger({ mode: 'view', step: 45 })}>
            {leaderboard.map((entry) => (
              <li key={entry.rank} className="blitz-standing-row">
                <span className="blitz-standing-place">{entry.rank}</span>
                <span className="blitz-standing-name">{entry.username}</span>
                <span className="blitz-standing-score">{entry.score}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <details className="blitz-entry-guide">
        <summary>Como funciona</summary>
        <dl>
          <div><dt>Três vidas</dt><dd>Cada erro custa uma vida. A cada 5 rodadas certas seguidas, você recupera uma, até três.</dd></div>
          <div><dt>Combos</dt><dd>Acertos seguidos aumentam o multiplicador até 5x.</dd></div>
          <div><dt>Modos mistos</dt><dd>Tradução, escrita, pares, escuta e fala, na mesma partida.</dd></div>
        </dl>
      </details>
    </div>
  )
}
