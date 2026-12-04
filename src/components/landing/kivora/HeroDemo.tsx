'use client'

import { useRef } from 'react'
import { CalendarDays, Check, Signal, Volume2 } from 'lucide-react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import styles from './KivoraLanding.module.css'

const answer = 'I’d like a coffee, please.'

/** The hero's orchestrated moment: a short tutor exchange that plays once and stops, then the layers drift on scroll. */
export default function HeroDemo() {
  const root = useRef<HTMLDivElement>(null)
  const lite = useLandingLite()

  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const select = gsap.utils.selector(root)
      const typed = select('[data-typed]')[0] as HTMLElement
      const pill = select('[data-listening]')[0] as HTMLElement
      const proxy = { chars: 0 }
      const write = () => { typed.textContent = answer.slice(0, Math.round(proxy.chars)) }

      const timeline = gsap.timeline({ defaults: { duration: .5, ease: 'power2.out' }, delay: .35 })
        .from(select('[data-window]'), { y: 18, opacity: .6, duration: .7, clearProps: 'transform,opacity' }, 0)
        .from(select('[data-panel]'), { scale: .94, opacity: .35, stagger: .08, duration: .8, clearProps: 'transform,opacity' }, 0)
        .from(select('[data-sticker]'), { scale: .6, opacity: 0, duration: .5, ease: 'back.out(2)', clearProps: 'transform,opacity' }, .5)
        .from(select('[data-step="tutor"]'), { y: 8, opacity: 0, clearProps: 'transform,opacity' }, .45)
        .set(select('[data-step="user"]'), { opacity: 1 }, .9)
        .call(() => { pill.dataset.listening = 'true'; proxy.chars = 0; write() }, undefined, .9)
        .to(proxy, { chars: answer.length, duration: 1.3, ease: 'none', onUpdate: write }, .95)
        .call(() => { pill.dataset.listening = 'false' }, undefined, 2.3)
        .from(select('[data-step="tip"]'), { y: 10, opacity: 0, clearProps: 'transform,opacity' }, 2.35)
        .from(select('[data-step="reply"]'), { y: 8, opacity: 0, clearProps: 'transform,opacity' }, 2.8)
        .from(select('[data-tile]'), { scale: .9, opacity: .3, duration: .6, clearProps: 'transform,opacity' }, 3)

      // Layers drift apart as the hero scrolls away.
      gsap.timeline({ defaults: { force3D: true }, scrollTrigger: { trigger: root.current, start: 'top 55%', end: 'bottom top', scrub: .8 } })
        .to(select('[data-panel="lime"]'), { y: -70, ease: 'none' }, 0)
        .to(select('[data-panel="halftone"]'), { y: -30, ease: 'none' }, 0)
        .to(select('[data-sticker]'), { y: -130, ease: 'none' }, 0)
        .to(select('[data-tile]'), { y: -100, ease: 'none' }, 0)

      gsap.set(select('[data-step="user"]'), { opacity: 0 })
      return () => {
        timeline.kill()
        typed.textContent = answer
        pill.dataset.listening = 'false'
      }
    })
    return () => media.revert()
  }, { scope: root, dependencies: [lite], revertOnUpdate: true })

  return (
    <div ref={root} className={styles.stage} aria-hidden="true">
      <div data-panel="lime" className={styles.panelLime}>
        <svg viewBox="0 0 200 400" preserveAspectRatio="none" className={styles.scribble}>
          <path d="M20 40c60 10 40 70 110 60s30-80 50-30-90 90-40 150 100 10 40 90-120 20-90 70" />
          <path d="M10 300c40-30 90 20 130-10s20-60 50-40" />
        </svg>
      </div>
      <div data-panel="halftone" className={styles.panelHalftone} />
      <div data-sticker className={styles.sticker}><span lang="en">hello!</span></div>
      <div data-window className={styles.window}>
        <div className={styles.windowBar}><i /><i /><i /></div>
        <p className={styles.windowTitle}>Pedindo um café</p>
        <div className={styles.windowMeta}>
          <span><CalendarDays size={14} strokeWidth={1.7} /> Hoje</span>
          <span><Signal size={14} strokeWidth={1.7} /> A2</span>
        </div>
        <div className={styles.thread}>
          <p data-step="tutor" className={styles.tutorLine}>
            <span className={styles.speaker}>Tutor</span>
            <span lang="en">Hi! What can I get you today?</span>
            <Volume2 size={15} strokeWidth={1.7} className={styles.lineIcon} />
          </p>
          <p data-step="user" className={styles.userLine}>
            <span className={styles.speaker}>Você</span>
            <span lang="en"><span data-typed>{answer}</span><i className={styles.caret} /></span>
          </p>
          <p data-step="tip" className={styles.tipLine}>
            <Check size={15} strokeWidth={2} />
            <span>Perfeito. Também dá pra dizer <em lang="en">“Can I get a coffee?”</em></span>
          </p>
          <p data-step="reply" className={styles.tutorLine}>
            <span className={styles.speaker}>Tutor</span>
            <span lang="en">Sure! Hot or iced?</span>
          </p>
        </div>
        <div data-listening="false" className={styles.listening}>
          <span className={styles.bars}><i /><i /><i /><i /></span>
          Ouvindo
        </div>
      </div>
      <div data-tile className={styles.tile}>
        <p className={styles.tileLabel}>Revisão de hoje</p>
        <p className={styles.tileWord} lang="en">seat</p>
        <p className={styles.tileMeaning}>assento, lugar</p>
        <div className={styles.tileProgress}><span style={{ width: '62%' }} /></div>
        <p className={styles.tileCount}>5 de 8 palavras</p>
      </div>
    </div>
  )
}
