'use client'

import type { CSSProperties, Ref } from 'react'
import styles from './BlitzCelebration.module.css'

type Props = {
  score: number
  total: number
  results: Array<{ phrase: string, correct: boolean }>
  titleRef: Ref<HTMLParagraphElement>
  titleClassName?: string
  onReplay: () => void
  replayClassName?: string
}

const tones = ['lime', 'olive', 'sand', 'sky'] as const
const shapes = ['dot', 'star', 'bar'] as const

// Deterministic burst: spread evenly around the seal, with a little jitter in reach and spin.
const burst = Array.from({ length: 20 }, (_, index) => {
  const angle = (index / 20) * Math.PI * 2 + (index % 3) * .17
  const reach = 84 + ((index * 37) % 52)
  return {
    shape: shapes[index % shapes.length],
    tone: tones[index % tones.length],
    style: {
      '--x': `${Math.round(Math.cos(angle) * reach)}px`,
      '--y': `${Math.round(Math.sin(angle) * reach)}px`,
      '--r0': `${Math.round(angle * 180 / Math.PI) + 90}deg`,
      '--spin': `${((index * 67) % 240) - 120}deg`,
      '--wait': `${(index % 4) * .035}s`,
    } as CSSProperties,
  }
})

const sparkles = [
  { '--sx': '-74px', '--sy': '-46px', '--wait': '0s' },
  { '--sx': '78px', '--sy': '-28px', '--wait': '.7s' },
  { '--sx': '58px', '--sy': '60px', '--wait': '1.3s' },
].map(style => style as CSSProperties)

const copy = {
  perfect: { title: 'Rodada perfeita.', note: 'No Blitz completo, isso já valeria pontos no ranking da semana.' },
  close: { title: 'Quase perfeita.', note: 'Mais uma rodada e você fecha o placar.' },
  start: { title: 'Bom começo.', note: 'Cada rodada fixa as frases um pouco mais.' },
  zero: { title: 'Faz parte do treino.', note: 'Agora você já sabe as respostas. Tenta de novo?' },
}

export default function BlitzCelebration({ score, total, results, titleRef, titleClassName, onReplay, replayClassName }: Props) {
  const tier = score === total ? 'perfect' : score === total - 1 && score > 0 ? 'close' : score > 0 ? 'start' : 'zero'
  const { title, note } = copy[tier]

  return (
    <div className={styles.result} data-tier={tier} style={{ '--fill': score / total, '--n': score } as CSSProperties}>
      <div className={styles.seal} aria-hidden="true">
        <span className={styles.glow} />
        {tier === 'perfect' && <span className={styles.rays} />}
        <span className={styles.disc}>
          {/* Track, arc and notches are separate layers: the arc swings into place as a whole picture, so the
              compositor turns it instead of the page redrawing a dash offset every frame. */}
          <svg className={styles.ring} viewBox="0 0 120 120">
            <circle className={styles.track} cx="60" cy="60" r="52" pathLength={1} />
          </svg>
          {score > 0 && (
            <svg className={`${styles.ring} ${styles.arcRing}`} viewBox="0 0 120 120">
              <circle className={styles.arc} cx="60" cy="60" r="52" pathLength={1} />
            </svg>
          )}
          <svg className={styles.ring} viewBox="0 0 120 120">
            {Array.from({ length: total }, (_, index) => (
              <line key={index} className={styles.notch} x1="60" y1="3" x2="60" y2="13"
                transform={`rotate(${(index / total) * 360} 60 60)`} />
            ))}
          </svg>
          <span className={styles.count}>
            <span className={styles.digits}>
              {Array.from({ length: total + 2 }, (_, digit) => <span key={digit}>{digit <= total ? digit : ''}</span>)}
            </span>
            <small>/{total}</small>
          </span>
        </span>
        {tier === 'perfect' && (
          <span className={styles.burst}>
            {burst.map((piece, index) => (
              <i key={index} data-shape={piece.shape} data-tone={piece.tone} style={piece.style} />
            ))}
          </span>
        )}
        {tier === 'close' && sparkles.map((style, index) => <i key={index} className={styles.sparkle} style={style} />)}
      </div>

      <p ref={titleRef} tabIndex={-1} aria-live="polite" className={`${titleClassName ?? ''} ${styles.title}`}>
        {title.split(' ').map((word, index) => (
          <span key={index} style={{ '--i': index } as CSSProperties}>{word}{' '}</span>
        ))}
      </p>
      <p className={styles.note}>
        Você acertou {score} de {total}. {note}
      </p>

      <ol className={styles.recap} aria-label="Resumo das rodadas">
        {results.map((result, index) => (
          <li key={result.phrase} data-correct={result.correct} style={{ '--i': index } as CSSProperties}>
            <span className={styles.mark} aria-hidden="true">
              {result.correct
                ? <svg viewBox="0 0 16 16"><path d="M3.5 8.4 6.6 11.3 12.5 4.9" /></svg>
                : <svg viewBox="0 0 16 16"><path d="M5 5l6 6M11 5l-6 6" /></svg>}
            </span>
            <span lang="en">{result.phrase}</span>
            <span className={styles.visuallyHidden}>{result.correct ? ', acertou' : ', errou'}</span>
          </li>
        ))}
      </ol>

      <button type="button" className={`${replayClassName ?? ''} ${styles.replay}`} onClick={onReplay}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M15.4 7.2A6 6 0 1 0 16 11" /><path d="M16 3.5v4h-4" /></svg>
        Jogar de novo
      </button>
    </div>
  )
}
