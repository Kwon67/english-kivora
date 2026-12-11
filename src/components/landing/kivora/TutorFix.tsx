'use client'

import { useRef } from 'react'
import { CalendarDays, Mic, MonitorSmartphone, Signal, Sparkles, Wand2 } from 'lucide-react'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import styles from './KivoraLanding.module.css'

const draft = 'Where is the station more near?'

/**
 * The tutor window stays in view while the reader scrolls: the learner types,
 * asks for a review, and the corrected sentence and tip appear. On large
 * screens the scroll drives it; elsewhere it plays once on arrival.
 */
export default function TutorFix() {
  const root = useRef<HTMLElement>(null)
  const lite = useLandingLite()

  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()
    // Mouse screens with room: the window pins and the scroll scrubs the correction.
    media.add('(min-width: 1024px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)', () => {
      const select = gsap.utils.selector(root)
      const typed = select('[data-fix-typed]')[0] as HTMLElement
      const points = select('[data-fix-point]')
      const proxy = { chars: 0 }
      // The scrub ticks every frame (120 or 240 times a second on fast screens), but the text only changes once per
      // letter. Writing it each tick made the browser redo the sentence's layout and paint on every frame.
      let shown = -1
      const write = () => {
        const next = Math.round(proxy.chars)
        if (next === shown) return
        shown = next
        typed.textContent = draft.slice(0, next)
      }

      // The point being shown lights up by colour (darker text, green icon, a lime mark under its key words). The others
      // stay fully readable: --on only mixes colours, it never fades the text.
      gsap.set(points, { '--on': 0 })
      gsap.timeline({
        defaults: { ease: 'power2.out', duration: .5 },
        scrollTrigger: { trigger: select('[data-fix-track]')[0], start: 'top top', end: 'bottom bottom', scrub: .5 },
      })
        .to(points[0], { '--on': 1, duration: .3 }, 0)
        .fromTo(proxy, { chars: 0 }, { chars: draft.length, duration: 1.4, ease: 'none', onUpdate: write }, .1)
        .from(select('[data-fix-press]'), { opacity: 0, y: 10, scale: .92, duration: .4 }, 1.5)
        .to(select('[data-fix-press]'), { scale: .94, duration: .12, yoyo: true, repeat: 1 }, 2)
        .to(points[0], { '--on': 0, duration: .3 }, 2.2)
        .to(points[1], { '--on': 1, duration: .3 }, 2.2)
        .from(select('[data-fix-strike]'), { scaleX: 0, transformOrigin: '0 50%', duration: .5 }, 2.3)
        .from(select('[data-fix-result]'), { opacity: 0, y: 18, duration: .6 }, 2.55)
        .from(select('[data-fix-highlight]'), { scaleX: 0, transformOrigin: '0 50%', duration: .5 }, 3)
        .from(select('[data-fix-tip]'), { opacity: 0, y: 12, duration: .5 }, 3.3)
        .to(points[1], { '--on': 0, duration: .3 }, 3.9)
        .to(points[2], { '--on': 1, duration: .3 }, 3.9)
        .from(select('[data-fix-reply]'), { opacity: 0, y: 14, duration: .5 }, 4)
        .to({}, { duration: .4 })

      return () => {
        typed.textContent = draft
        gsap.set(points, { clearProps: '--on' })
      }
    })
    // Everywhere else the exchange plays once on arrival, on a clock: JS only flips attributes and CSS transitions
    // on transform and opacity do the moving, so it runs at the screen's own rate (120 Hz on iPhone).
    media.add('(max-width: 1023px) and (prefers-reduced-motion: no-preference), (hover: none) and (prefers-reduced-motion: no-preference), (pointer: coarse) and (prefers-reduced-motion: no-preference)', () => {
      const section = root.current!
      const one = (query: string) => section.querySelector<HTMLElement>(query)!
      const typed = one('[data-fix-typed]')
      const points = Array.from(section.querySelectorAll<HTMLElement>('[data-fix-point]'))
      const timers: number[] = []
      const at = (ms: number, step: () => void) => { timers.push(window.setTimeout(step, ms)) }
      const on = (query: string) => () => { one(query).dataset.on = '' }
      const point = (index: number) => () => points.forEach((item, other) => { if (other === index) item.dataset.on = ''; else delete item.dataset.on })

      // Already on screen (a reload that kept the scroll): show the finished exchange rather than blank it and replay it.
      if (one('[data-fix-window]').getBoundingClientRect().top <= window.innerHeight * .72) return
      section.dataset.fixPlay = ''
      typed.textContent = ''
      const play = () => {
        at(0, point(0))
        for (let char = 1; char <= draft.length; char++) at(100 + char * (1400 / draft.length), () => { typed.textContent = draft.slice(0, char) })
        at(1500, on('[data-fix-press]'))
        at(2000, () => { one('[data-fix-press]').dataset.pulse = '' })
        at(2200, point(1))
        at(2300, on('[data-fix-strike]'))
        at(2550, on('[data-fix-result]'))
        at(3000, on('[data-fix-highlight]'))
        at(3300, on('[data-fix-tip]'))
        at(3900, point(2))
        at(4000, on('[data-fix-reply]'))
      }
      const watch = ScrollTrigger.create({ trigger: one('[data-fix-window]'), start: 'top 72%', once: true, onEnter: play })

      return () => {
        watch.kill()
        timers.forEach(window.clearTimeout)
        delete section.dataset.fixPlay
        typed.textContent = draft
        section.querySelectorAll<HTMLElement>('[data-on], [data-pulse]').forEach(item => { delete item.dataset.on; delete item.dataset.pulse })
      }
    })
    return () => media.revert()
  }, { scope: root, dependencies: [lite], revertOnUpdate: true })

  return (
    <section ref={root} id="tutor" className={styles.fix} aria-labelledby="fix-title">
      <div className={styles.fixTrack} data-fix-track>
        <div className={styles.fixSticky}>
          <div className={styles.fixCopy}>
            <h2 id="fix-title" data-reveal-lines>Fale do seu jeito. O tutor deixa natural.</h2>
            <ul className={styles.fixPoints}>
              <li data-fix-point><Mic size={22} strokeWidth={1.6} aria-hidden="true" /><span>Responda por voz ou texto, <strong>sem medo de errar</strong>.</span></li>
              <li data-fix-point><Wand2 size={22} strokeWidth={1.6} aria-hidden="true" /><span><strong>Correção na hora</strong>, com o porquê de cada ajuste.</span></li>
              <li data-fix-point><MonitorSmartphone size={22} strokeWidth={1.6} aria-hidden="true" /><span>Funciona <strong>no navegador e no celular</strong>.</span></li>
            </ul>
          </div>
          <div className={styles.fixWindow} data-fix-window aria-hidden="true">
            <div className={styles.windowBar}><i /><i /><i /></div>
            <p className={styles.windowTitle}>Pedindo direções</p>
            <div className={styles.windowMeta}>
              <span><CalendarDays size={14} strokeWidth={1.7} /> Hoje</span>
              <span><Signal size={14} strokeWidth={1.7} /> A2</span>
            </div>
            <div className={styles.thread}>
              <p className={styles.tutorLine}><span className={styles.speaker}>Tutor</span><span lang="en">Hi! Can I help you?</span></p>
              <p className={styles.userLine}>
                <span className={styles.speaker}>Você</span>
                <span lang="en" className={styles.fixDraft}><span data-fix-typed>{draft}</span><i data-fix-strike className={styles.fixStrike} /></span>
              </p>
              <span data-fix-press className={styles.fixPress}><Sparkles size={15} strokeWidth={1.8} /> Revisar com o tutor</span>
              <div data-fix-result className={styles.fixResult}>
                <p lang="en">Where’s the <span className={styles.fixRight}><i data-fix-highlight />nearest station</span>?</p>
                <p data-fix-tip className={styles.fixTip}><strong lang="en">More near</strong> vira <strong lang="en">nearest</strong>: adjetivo curto ganha <em>-est</em>.</p>
              </div>
              <p data-fix-reply className={styles.tutorLine}><span className={styles.speaker}>Tutor</span><span lang="en">Two blocks ahead, on your left.</span></p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
