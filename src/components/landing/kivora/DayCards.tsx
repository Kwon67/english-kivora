'use client'

import { useRef } from 'react'
import { Bus, MessageCircle, Moon, Sun, Utensils, Zap } from 'lucide-react'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import { cssEnter, easeOutExpo } from './cssEnter'
import styles from './KivoraLanding.module.css'

const moments = [
  { time: '07:40', place: 'No ônibus', Icon: Bus, Mark: Sun, title: 'Uma revisão rápida', text: 'As palavras que estão pra vencer voltam uma de cada vez.' },
  { time: '12:30', place: 'No almoço', Icon: Utensils, Mark: Zap, title: 'Uma rodada de Blitz', text: 'Rodadas curtas valendo pontos no ranking da semana.' },
  { time: '21:00', place: 'Antes de dormir', Icon: Moon, Mark: MessageCircle, title: 'Uma conversa com o tutor', text: 'Conte como foi o seu dia, por voz ou por texto.' },
]

const minutes = (time: string) => { const [hours, mins] = time.split(':').map(Number); return hours * 60 + mins }
const clock = (total: number) => {
  const value = ((Math.round(total) % 1440) + 1440) % 1440
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
}

/** Three moments of an ordinary day. The cards deal themselves onto the table as the section arrives, their clocks run
 *  up to the hour, and above them the sun crosses the sky from morning to noon and turns into the moon at night. */
export default function DayCards() {
  const root = useRef<HTMLOListElement>(null)
  const sky = useRef<HTMLDivElement>(null)
  const lite = useLandingLite()

  // The deal plays once on a clock as CSS transitions, so it stays on the compositor at the screen's own rate.
  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const row = root.current!
      const cards = Array.from(row.querySelectorAll<HTMLElement>('[data-day-card]'))
      const enters = cards.map((card, index) => cssEnter([card], {
        from: `translate3d(0, 90px, 0) rotate(${(index - 1) * 5}deg)`, opacity: 0, duration: 1.1, ease: easeOutExpo,
        delay: index * .12, trigger: row, start: 'top 82%',
      }))
      const lines = cssEnter(Array.from(row.querySelectorAll<HTMLElement>('[data-day-line]')), {
        from: 'scaleX(0)', origin: '0 50%', duration: 1.2, ease: 'cubic-bezier(.65, 0, .35, 1)', stagger: .12, delay: .2,
        trigger: row, start: 'top 82%',
      })
      // The clocks: each card's hour runs up from earlier in the day as the card lands (text only, a few dozen frames).
      const clocks = Array.from(row.querySelectorAll<HTMLElement>('[data-day-clock]'))
      const runs = row.getBoundingClientRect().top > window.innerHeight * .82
        ? clocks.map((element, index) => {
          const target = element.textContent ?? ''
          const end = minutes(target)
          const proxy = { value: end - 95 - index * 40 }
          element.textContent = clock(proxy.value)
          const tween = gsap.to(proxy, {
            value: end, duration: 1.5, ease: 'power3.out', delay: .15 + index * .12, paused: true,
            onUpdate: () => { element.textContent = clock(proxy.value) },
          })
          return { element, target, tween }
        })
        : []
      // The sky (wide screens only, where the three cards sit side by side): the sun climbs from the first card, peaks
      // over the second and sets into the moon over the third. The mover slides across; inside it the body rises and
      // falls on a half ellipse that matches the dashed path. Browser-run animations: compositor, screen rate.
      const stage = sky.current
      const skyAnimations: Animation[] = []
      if (runs.length && stage && getComputedStyle(stage).display !== 'none' && typeof stage.animate === 'function') {
        const pick = (selector: string) => stage.querySelector<HTMLElement>(selector)!
        const track = pick('[data-day-track]')
        const height = track.clientHeight
        const timing: KeyframeAnimationOptions = { duration: 2800, delay: 300, easing: 'cubic-bezier(.45, 0, .55, 1)', fill: 'backwards' }
        const steps = 24
        skyAnimations.push(
          pick('[data-day-mover]').animate([{ transform: 'translate3d(0, 0, 0)' }, { transform: 'translate3d(100%, 0, 0)' }], timing),
          pick('[data-day-body]').animate(Array.from({ length: steps + 1 }, (_, step) => {
            const t = step / steps
            return { transform: `translate3d(0, ${(-height * Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2))).toFixed(2)}px, 0)`, offset: t }
          }), timing),
          pick('[data-day-sun]').animate([
            { opacity: 1, transform: 'scale(1)' }, { opacity: 1, transform: 'scale(1)', offset: .7 },
            { opacity: 0, transform: 'scale(.3)', offset: .86 }, { opacity: 0, transform: 'scale(.3)' },
          ], timing),
          pick('[data-day-moon]').animate([
            { opacity: 0, transform: 'rotate(-90deg) scale(.3)' }, { opacity: 0, transform: 'rotate(-90deg) scale(.3)', offset: .74 },
            { opacity: 1, transform: 'rotate(-20deg) scale(1)', offset: .93 }, { opacity: 1, transform: 'rotate(-20deg) scale(1)' },
          ], timing),
        )
        skyAnimations.forEach(animation => animation.pause())
      }
      const watch = runs.length || skyAnimations.length
        ? ScrollTrigger.create({
          trigger: row, start: 'top 82%', once: true,
          onEnter: () => { runs.forEach(run => run.tween.play()); skyAnimations.forEach(animation => animation.play()) },
        })
        : null
      return () => {
        enters.forEach(cleanup => cleanup())
        lines()
        watch?.kill()
        runs.forEach(run => { run.tween.kill(); run.element.textContent = run.target })
        skyAnimations.forEach(animation => animation.cancel())
      }
    })
    // Mouse screens: the cards sway with the speed of the scroll, like paper on a table when the page moves fast, and
    // settle back when it stops. GSAP only eases one number (--lean on the row); CSS turns it into each card's own
    // rotate and translate, which compose with the entrance above instead of fighting it for transform.
    media.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', () => {
      const row = root.current!
      const lean = gsap.quickTo(row, '--lean', { duration: .7, ease: 'power3.out' })
      const watch = ScrollTrigger.create({
        trigger: row, start: 'top bottom', end: 'bottom top',
        onUpdate: self => lean(gsap.utils.clamp(-4, 4, self.getVelocity() / -400)),
        onLeave: () => lean(0), onLeaveBack: () => lean(0),
      })
      return () => { watch.kill(); gsap.set(row, { '--lean': 0 }) }
    })
    return () => media.revert()
  }, { scope: root, dependencies: [lite], revertOnUpdate: true })

  return (
    <>
    <div ref={sky} className={styles.daySky} aria-hidden="true">
      <div className={styles.dayTrack} data-day-track>
        <i className={styles.dayArc} />
        <div className={styles.dayMover} data-day-mover>
          <div className={styles.dayBody} data-day-body>
            <i className={styles.daySun} data-day-sun />
            <i className={styles.dayMoon} data-day-moon />
          </div>
        </div>
      </div>
    </div>
    <ol ref={root} className={styles.dayRow}>
      {moments.map(({ time, place, Icon, Mark, title, text }) => (
        <li key={time} data-day-card className={styles.dayCard}>
          <p className={styles.dayTime}><span data-day-clock>{time}</span><Icon size={18} strokeWidth={1.6} aria-hidden="true" />{place}</p>
          <i data-day-line className={styles.dayLine} aria-hidden="true" />
          <Mark className={styles.dayMark} size={30} strokeWidth={1.4} aria-hidden="true" />
          <h3>{title}</h3>
          <p>{text}</p>
        </li>
      ))}
    </ol>
    </>
  )
}
