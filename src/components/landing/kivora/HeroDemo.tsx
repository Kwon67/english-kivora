'use client'

import { useRef } from 'react'
import { CalendarDays, Check, Signal, Sparkles, Volume2 } from 'lucide-react'
import { gsap, ScrollTrigger, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import styles from './KivoraLanding.module.css'

const said = ['i want one coffee please', 'how much is?']
const reviewBefore = { word: 'seat', meaning: 'assento, lugar', count: '5 de 8 palavras', progress: .62 }
const reviewAfter = { word: 'I’d like', meaning: 'eu gostaria de', count: '6 de 8 palavras', progress: .75 }
const pillStates = ['listen', 'fix', 'work', 'done'] as const
type PillState = typeof pillStates[number]

const shut = 'inset(0% 0% 100% 0%)'
const open = 'inset(0% 0% 0% 0%)'
const gone = 'inset(100% 0% 0% 0%)'

/**
 * The hero's product loop: the learner speaks a rough sentence, asks for a fix, and the window rewrites it in place.
 * Without motion (lite devices, reduced motion, no JS) the window simply shows the finished correction.
 */
export default function HeroDemo() {
  const root = useRef<HTMLDivElement>(null)
  const lite = useLandingLite()

  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches
      const select = gsap.utils.selector(root)
      const one = (query: string) => select(query)[0] as HTMLElement
      const pill = one('[data-pill]')
      const states = new Map(pillStates.map(name => [name, one(`[data-pill-state="${name}"]`)]))
      const typed = select('[data-typed]') as HTMLElement[]
      const lines = select('[data-said]') as HTMLElement[]
      const draft = one('[data-draft]')
      const fixed = one('[data-fixed]')
      const sweep = one('[data-sweep]')
      const tile = { word: one('[data-tile-word]'), meaning: one('[data-tile-meaning]'), count: one('[data-tile-count]'), bar: one('[data-tile-bar]'), badge: one('[data-tile-badge]') }
      const proxies = said.map(() => ({ chars: 0 }))
      const write = (index: number) => () => { typed[index].textContent = said[index].slice(0, Math.round(proxies[index].chars)) }
      const fillTile = (review: typeof reviewBefore) => {
        tile.word.textContent = review.word
        tile.meaning.textContent = review.meaning
        tile.count.textContent = review.count
      }
      const widthOf = (name: PillState) => states.get(name)!.offsetWidth
      const reset = () => {
        proxies.forEach((proxy, index) => { proxy.chars = 0; write(index)() })
        lines.forEach(line => { line.dataset.typing = 'false' })
        fillTile(reviewBefore)
      }

      // One pill morphs between its four states: only the active state shows, and the pill's width follows it.
      const toState = (timeline: gsap.core.Timeline, name: PillState, at: number) => timeline
        .call(() => { pill.dataset.state = name }, undefined, at)
        .to(pill, { width: () => widthOf(name), duration: .55, ease: 'expo.out' }, at)
        .to(pillStates.filter(other => other !== name).map(other => states.get(other)!), { opacity: 0, y: -6, duration: .16, ease: 'power1.in' }, at)
        .fromTo(states.get(name)!, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .36, ease: 'power3.out', immediateRender: false }, at + .1)

      const loop = gsap.timeline({ repeat: -1, paused: true, defaults: { ease: 'power2.out' }, onRepeat: reset })
        .set(draft, { clipPath: open, opacity: 1 }, 0)
        .set(fixed, { clipPath: shut, opacity: 1 }, 0)
        .set(sweep, { yPercent: 0, opacity: 0 }, 0)
        .set([tile.word, tile.meaning], { y: 0, opacity: 1 }, 0)
        .set(tile.bar, { scaleX: reviewBefore.progress }, 0)
        .set(tile.badge, { opacity: 0, scale: .6 }, 0)
      toState(loop, 'listen', 0)
      said.forEach((sentence, index) => {
        const start = .45 + index * 1.75
        const end = start + sentence.length * .055
        loop
          .call(() => { lines[index].dataset.typing = 'true' }, undefined, start)
          .to(proxies[index], { chars: sentence.length, duration: end - start, ease: 'none', onUpdate: write(index) }, start)
          .call(() => { lines[index].dataset.typing = 'false' }, undefined, end + .3)
      })
      toState(loop, 'fix', 3.5)
      loop
        .to(pill, { scale: .93, duration: .12, ease: 'power2.in' }, 4.35)
        .to(pill, { scale: 1, duration: .6, ease: 'elastic.out(1, .5)' }, 4.47)
      toState(loop, 'work', 4.5)
      // The rewrite sweeps down the window: the rough sentence clips away above the line, the fixed one appears below it.
      loop
        .to(sweep, { opacity: 1, duration: .15 }, 4.6)
        .to([sweep], { yPercent: 100, duration: 1.3, ease: 'power2.inOut' }, 4.6)
        .to(draft, { clipPath: gone, duration: 1.3, ease: 'power2.inOut' }, 4.6)
        .to(fixed, { clipPath: open, duration: 1.3, ease: 'power2.inOut' }, 4.6)
        .from(select('[data-fixed] > *'), { y: 12, opacity: 0, stagger: .16, duration: .6, immediateRender: false }, 4.7)
        .to(sweep, { opacity: 0, duration: .25 }, 5.7)
      toState(loop, 'done', 5.95)
      loop
        .fromTo(select('[data-toggle-dot]'), { xPercent: -100 }, { xPercent: 0, duration: .6, ease: 'expo.inOut', immediateRender: false }, 6.1)
        // The correction becomes tomorrow's review.
        .to([tile.word, tile.meaning], { y: -8, opacity: 0, duration: .2, ease: 'power1.in' }, 6.25)
        .call(() => fillTile(reviewAfter), undefined, 6.45)
        .fromTo([tile.word, tile.meaning], { y: 10, opacity: 0 }, { y: 0, opacity: 1, duration: .5, stagger: .06, immediateRender: false }, 6.45)
        .to(tile.bar, { scaleX: reviewAfter.progress, duration: .9, ease: 'expo.out' }, 6.5)
        .to(tile.badge, { opacity: 1, scale: 1, duration: .45, ease: 'back.out(2.4)' }, 6.6)
        // Hold the finished state, then clear the page for the next round.
        .to([fixed, tile.badge], { opacity: 0, duration: .45, ease: 'power1.in' }, 10.3)
        .to([tile.word, tile.meaning], { opacity: 0, duration: .3, ease: 'power1.in' }, 10.35)
        .set({}, {}, 10.9)

      // Opening state, before the loop's first frame.
      pill.dataset.state = 'listen'
      gsap.set(pill, { width: widthOf('listen') })
      gsap.set(pillStates.filter(name => name !== 'listen').map(name => states.get(name)!), { opacity: 0 })
      gsap.set(draft, { clipPath: open, opacity: 1 })
      gsap.set(fixed, { clipPath: shut })
      gsap.set(sweep, { opacity: 0 })
      gsap.set(tile.bar, { scaleX: reviewBefore.progress })
      gsap.set(tile.badge, { opacity: 0, scale: .6 })
      reset()

      // The window rises in and the collage settles around it; transforms the scroll drift also uses stay on scale.
      const intro = gsap.timeline({ defaults: { duration: .9, ease: 'expo.out' }, delay: .2 })
        .from(select('[data-window]'), { y: 36, opacity: 0, scale: .97, transformOrigin: '50% 100%', duration: 1.1, clearProps: 'transform,opacity' }, 0)
        .from(select('[data-panel]'), { scale: .9, opacity: 0, stagger: .1, duration: 1.2, clearProps: 'opacity' }, .06)
        .from(select('[data-sticker]'), { scale: .5, opacity: 0, rotate: -18, duration: .7, ease: 'back.out(2)', clearProps: 'opacity' }, .55)
        .from(select('[data-tile]'), { scale: .9, opacity: 0, duration: .9, clearProps: 'opacity' }, .4)

      // The loop only runs while the hero is on screen and the tab is visible.
      let visible = true
      let ready = false
      const sync = () => { if (ready && visible && !document.hidden) loop.play(); else loop.pause() }
      intro.call(() => { ready = true; sync() }, undefined, .45)
      const watch = ScrollTrigger.create({ trigger: root.current, start: 'top bottom', end: 'bottom top', onToggle: self => { visible = self.isActive; sync() } })
      document.addEventListener('visibilitychange', sync)

      // Layers drift apart as the hero scrolls away: scrubbed here on mouse screens, from CSS scroll-driven
      // animation on touch screens (120 Hz scroll on iPhone outruns a 60 Hz JS scrub).
      if (finePointer) {
        gsap.timeline({ defaults: { force3D: true }, scrollTrigger: { trigger: root.current, start: 'top 55%', end: 'bottom top', scrub: .8 } })
          .to(select('[data-panel="lime"]'), { y: -70, ease: 'none' }, 0)
          .to(select('[data-panel="halftone"]'), { y: -30, ease: 'none' }, 0)
          .to(select('[data-sticker]'), { y: -130, ease: 'none' }, 0)
          .to(select('[data-tile]'), { y: -100, ease: 'none' }, 0)
      }

      return () => {
        document.removeEventListener('visibilitychange', sync)
        watch.kill()
        loop.kill()
        intro.kill()
        said.forEach((sentence, index) => { typed[index].textContent = sentence })
        lines.forEach(line => { line.dataset.typing = 'false' })
        pill.dataset.state = 'done'
        fillTile(reviewAfter)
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
          <p className={styles.tutorLine}>
            <span className={styles.speaker}>Tutor</span>
            <span lang="en">Hi! What can I get you today?</span>
            <Volume2 size={15} strokeWidth={1.7} className={styles.lineIcon} />
          </p>
          <div className={styles.rewrite}>
            <div data-draft className={styles.draft}>
              {said.map((sentence, index) => (
                <p key={sentence} data-said data-typing="false" className={styles.saidLine}>
                  <span className={styles.speaker}>{index === 0 ? 'Você' : ''}</span>
                  <span lang="en"><span data-typed>{sentence}</span><i className={styles.caret} /></span>
                </p>
              ))}
            </div>
            <div data-fixed className={styles.fixed}>
              <p className={styles.userLine}>
                <span className={styles.speaker}>Você</span>
                <span lang="en"><mark>I’d like a</mark> coffee, please. How much <mark>is it</mark>?</span>
              </p>
              <p className={styles.tipLine}>
                <Check size={15} strokeWidth={2} />
                <span><em lang="en">“I’d like”</em> pede com educação, e <em lang="en">“is it”</em> fecha a pergunta.</span>
              </p>
              <p className={styles.tutorLine}>
                <span className={styles.speaker}>Tutor</span>
                <span lang="en">Sure! Hot or iced?</span>
              </p>
            </div>
            <i data-sweep className={styles.sweep} />
          </div>
        </div>
        <div className={styles.pillDock}>
          <div data-pill data-state="done" className={styles.pill}>
            <span data-pill-state="listen" className={styles.pillState}>
              <span className={styles.bars}><i /><i /><i /><i /></span>
              Ouvindo
            </span>
            <span data-pill-state="fix" className={styles.pillState}>
              <Sparkles size={15} strokeWidth={1.8} />
              Ajustar minha frase
            </span>
            <span data-pill-state="work" className={styles.pillState}>
              <i className={styles.spinner} />
              Ajustando
            </span>
            <span data-pill-state="done" className={`${styles.pillState} ${styles.toggle}`}>
              <i data-toggle-dot className={styles.toggleDot} />
              <span>Sua frase</span>
              <span>Ajustada</span>
            </span>
          </div>
        </div>
      </div>
      <div data-tile className={styles.tile}>
        <p className={styles.tileLabel}>Para revisar <span data-tile-badge className={styles.tileBadge}>nova</span></p>
        <p data-tile-word className={styles.tileWord} lang="en">{reviewAfter.word}</p>
        <p data-tile-meaning className={styles.tileMeaning}>{reviewAfter.meaning}</p>
        <div className={styles.tileProgress}><span data-tile-bar style={{ transform: `scaleX(${reviewAfter.progress})` }} /></div>
        <p data-tile-count className={styles.tileCount}>{reviewAfter.count}</p>
      </div>
    </div>
  )
}
