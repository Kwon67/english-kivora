'use client'

import { useRef } from 'react'
import { CalendarDays, Mic, MonitorSmartphone, Signal, Sparkles, Wand2 } from 'lucide-react'
import { gsap, useGSAP } from '@/lib/gsap'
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
    media.add({ wide: '(min-width: 1024px)', narrow: '(max-width: 1023px)', motion: '(prefers-reduced-motion: no-preference)' }, context => {
      const { wide, motion } = context.conditions as { wide: boolean; motion: boolean }
      if (!motion) return
      const select = gsap.utils.selector(root)
      const typed = select('[data-fix-typed]')[0] as HTMLElement
      const points = select('[data-fix-point]')
      const proxy = { chars: 0 }
      const write = () => { typed.textContent = draft.slice(0, Math.round(proxy.chars)) }

      gsap.set(points, { opacity: .32 })
      gsap.timeline({
        defaults: { ease: 'power2.out', duration: .5 },
        scrollTrigger: wide
          ? { trigger: select('[data-fix-track]')[0], start: 'top top', end: 'bottom bottom', scrub: .5 }
          : { trigger: select('[data-fix-window]')[0], start: 'top 72%', once: true },
      })
        .to(points[0], { opacity: 1, duration: .3 }, 0)
        .fromTo(proxy, { chars: 0 }, { chars: draft.length, duration: 1.4, ease: 'none', onUpdate: write }, .1)
        .from(select('[data-fix-press]'), { opacity: 0, y: 10, scale: .92, duration: .4 }, 1.5)
        .to(select('[data-fix-press]'), { scale: .94, duration: .12, yoyo: true, repeat: 1 }, 2)
        .to(points[0], { opacity: .32, duration: .3 }, 2.2)
        .to(points[1], { opacity: 1, duration: .3 }, 2.2)
        .from(select('[data-fix-strike]'), { scaleX: 0, transformOrigin: '0 50%', duration: .5 }, 2.3)
        .from(select('[data-fix-result]'), { opacity: 0, y: 18, duration: .6 }, 2.55)
        .from(select('[data-fix-highlight]'), { scaleX: 0, transformOrigin: '0 50%', duration: .5 }, 3)
        .from(select('[data-fix-tip]'), { opacity: 0, y: 12, duration: .5 }, 3.3)
        .to(points[1], { opacity: .32, duration: .3 }, 3.9)
        .to(points[2], { opacity: 1, duration: .3 }, 3.9)
        .from(select('[data-fix-reply]'), { opacity: 0, y: 14, duration: .5 }, 4)
        .to({}, { duration: .4 })

      return () => { typed.textContent = draft }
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
