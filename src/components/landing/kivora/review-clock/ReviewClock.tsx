import landing from '../KivoraLanding.module.css'
import { clockSvg } from './compose'
import { dialAngle, easeAngle, freshCard, WORDS } from './model'
import ReviewClockLive from './ReviewClockLive'
import styles from './ReviewClock.module.css'

const LABEL = 'Relógio da revisão: um mostrador de 1 minuto a 1 ano mostra quando a palavra volta, com quatro teclas de resposta, um suporte com o flashcard e um mostrador pequeno de facilidade.'

/**
 * The review clock, right under the hero: a desk instrument that runs the app's own scheduler.
 * The figure is drawn here once, at rest, and the live part only moves its hands, card and keys.
 */
export default function ReviewClock() {
  const card = freshCard()
  const svg = clockSvg({ word: WORDS[0], hand: dialAngle(0), now: dialAngle(0), ease: easeAngle(card.easeFactor), card: 1, pegs: 0, due: true }, LABEL)

  return (
    <section className={styles.section} aria-labelledby="clock-title" id="relogio">
      <div className={styles.head}>
        <p className={landing.kicker} data-rise>Revisão espaçada</p>
        <h2 id="clock-title" data-reveal-lines>Cada palavra volta <em>na hora certa.</em></h2>
        <p data-rise=".1">Este relógio roda o mesmo cálculo da revisão do app. Diga o quanto lembrou e veja quando a palavra volta.</p>
      </div>
      <ReviewClockLive svg={svg} />
      <p className={styles.caption} data-rise>
        O ponteiro verde marca a próxima revisão numa escala de 1 minuto a 1 ano. Os pinos contam as revisões em que você lembrou e o mostrador pequeno mostra a facilidade da palavra.
      </p>
    </section>
  )
}
