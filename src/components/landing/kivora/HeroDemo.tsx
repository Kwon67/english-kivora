'use client'

import { useEffect, useRef, type CSSProperties } from 'react'
import { CalendarDays, Check, Signal, Sparkles, Volume2 } from 'lucide-react'
import { gsap, useGSAP } from '@/lib/gsap'
import { motionCalm, mouseMotion } from '@/lib/motionMedia'
import styles from './KivoraLanding.module.css'

const said = ['i want one coffee please', 'how much is?']
const reviewBefore = { word: 'seat', meaning: 'assento, lugar', count: '5 de 8 palavras', progress: .62 }
const reviewAfter = { word: 'I’d like', meaning: 'eu gostaria de', count: '6 de 8 palavras', progress: .75 }
/** Milliseconds into the window's entrance (.2s of delay, then an expo ease) when it is as good as still. */
const settled = 900
type PillState = 'listen' | 'fix' | 'work' | 'done'

/**
 * The hero's product loop: the learner speaks a rough sentence, asks for a fix, and the window rewrites it in place.
 * A JS clock only flips data attributes; every move is a CSS transition or keyframe on transform and opacity, so the
 * compositor runs it at the screen's own rate (120 Hz on iPhone, where JS animation is held to 60).
 * With reduced motion the round plays once, on fades alone, and rests on the finished correction. Without JS the window
 * shows that finished correction from the start.
 */
export default function HeroDemo() {
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const stage = root.current
    if (!stage) return
    const calm = window.matchMedia(motionCalm).matches
    const one = (query: string) => stage.querySelector<HTMLElement>(query)!
    const pill = one('[data-pill]')
    const tile = one('[data-tile]')
    const rewrite = one('[data-rewrite]')
    const typed = Array.from(stage.querySelectorAll<HTMLElement>('[data-typed]'))
    const lines = Array.from(stage.querySelectorAll<HTMLElement>('[data-said]'))
    const word = one('[data-tile-word]')
    const meaning = one('[data-tile-meaning]')
    const count = one('[data-tile-count]')
    const bar = one('[data-tile-bar]')

    const timers: number[] = []
    const at = (ms: number, step: () => void) => { timers.push(window.setTimeout(step, ms)) }
    const setPill = (state: PillState) => { pill.dataset.prev = pill.dataset.state; pill.dataset.state = state }
    const fillTile = (review: typeof reviewBefore) => {
      word.textContent = review.word
      meaning.textContent = review.meaning
      count.textContent = review.count
      bar.style.transform = `scaleX(${review.progress})`
    }

    let visible = false
    let running = false
    const cycle = () => {
      if (!visible || document.hidden) { running = false; return }
      running = true
      timers.length = 0
      // Reset without motion: the first frame of a round is the empty draft and yesterday's review.
      delete pill.dataset.prev
      delete pill.dataset.dot
      pill.dataset.state = 'listen'
      rewrite.dataset.rw = 'draft'
      typed.forEach(node => { node.textContent = '' })
      delete tile.dataset.badge
      delete tile.dataset.bar
      fillTile(reviewBefore)
      tile.dataset.swap = 'in'

      said.forEach((sentence, index) => {
        // Quick typing, so the draft is never a bare "Você" for long: both lines are in by about 1.7s.
        const start = 150 + index * 1100
        at(start, () => { lines[index].dataset.typing = 'true' })
        for (let char = 1; char <= sentence.length; char++) at(start + char * 35, () => { typed[index].textContent = sentence.slice(0, char) })
        at(start + sentence.length * 35 + 250, () => { lines[index].dataset.typing = 'false' })
      })
      at(2200, () => setPill('fix'))
      at(2900, () => setPill('work'))
      // The rewrite sweeps down the window: the rough lines lift away, the fixed ones settle in behind the line.
      at(3000, () => { rewrite.dataset.rw = 'fixed' })
      at(4350, () => setPill('done'))
      at(4500, () => { pill.dataset.dot = '' })
      // The correction becomes tomorrow's review.
      at(4650, () => { tile.dataset.swap = 'out' })
      at(4850, () => { fillTile(reviewAfter); tile.dataset.bar = 'after'; tile.dataset.swap = 'in' })
      at(5000, () => { tile.dataset.badge = '' })
      if (calm) return
      // Hold the finished conversation for over five seconds, then clear the page for the next round.
      at(10300, () => { rewrite.dataset.rw = 'clear'; delete tile.dataset.badge })
      at(10350, () => { tile.dataset.swap = 'gone' })
      at(10900, cycle)
    }

    // The loop only runs while the hero is on screen and the tab is visible; a round in progress finishes first.
    const wake = () => { if (visible && !document.hidden && !running) cycle() }
    const observer = new IntersectionObserver(entries => { visible = entries[entries.length - 1].isIntersecting; wake() })
    stage.dataset.live = ''
    // The first round starts as the window lands. Its entrance is CSS and began with the first paint, so on a slow phone
    // or connection it is long over by the time this runs: wait only for what is left of it, never a fixed pause on top.
    const [entrance] = one('[data-window]').getAnimations()
    const played = entrance ? Number(entrance.currentTime ?? 0) : settled
    at(Math.max(0, settled - played), () => { observer.observe(stage) })
    document.addEventListener('visibilitychange', wake)

    return () => {
      timers.forEach(window.clearTimeout)
      observer.disconnect()
      document.removeEventListener('visibilitychange', wake)
      delete stage.dataset.live
      said.forEach((sentence, index) => { typed[index].textContent = sentence })
      lines.forEach(line => { line.dataset.typing = 'false' })
      pill.dataset.state = 'done'
      pill.dataset.dot = ''
      delete pill.dataset.prev
      rewrite.dataset.rw = 'fixed'
      fillTile(reviewAfter)
      delete tile.dataset.swap
    }
  }, [])

  // Layers drift apart as the hero scrolls away, scrubbed on mouse screens only: a scrub on touch would run at
  // 60 Hz against a 120 Hz scroll.
  useGSAP(() => {
    const media = gsap.matchMedia()
    media.add(mouseMotion, () => {
      const select = gsap.utils.selector(root)
      const layers = select('[data-panel], [data-sticker], [data-tile]') as HTMLElement[]
      // GSAP reads where a layer stands when it first moves it. In a short window the hero is already past the start
      // line, so reading during the CSS entrance kept the sticker small and tilted for good. Wait for the entrance.
      const entrances = layers.flatMap(layer => layer.getAnimations())
        .filter(animation => animation.effect?.getComputedTiming().iterations !== Infinity)
      let live = true
      let drift: gsap.core.Timeline | undefined
      void Promise.allSettled(entrances.map(animation => animation.finished)).then(() => {
        if (!live) return
        drift = gsap.timeline({ defaults: { force3D: true }, scrollTrigger: { trigger: root.current, start: 'top 55%', end: 'bottom top', scrub: .8 } })
          .to(select('[data-panel="lime"]'), { y: -70, ease: 'none' }, 0)
          .to(select('[data-panel="halftone"]'), { y: -30, ease: 'none' }, 0)
          .to(select('[data-sticker]'), { y: -130, ease: 'none' }, 0)
          .to(select('[data-tile]'), { y: -100, ease: 'none' }, 0)
      })
      return () => {
        live = false
        drift?.scrollTrigger?.kill()
        drift?.kill()
        if (drift) gsap.set(layers, { clearProps: 'transform,translate,rotate,scale' })
      }
    })
    return () => media.revert()
  }, { scope: root })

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
          <div data-rewrite data-rw="fixed" className={styles.rewrite}>
            <div data-draft className={styles.draft}>
              {said.map((sentence, index) => (
                <p key={sentence} data-said data-typing="false" className={styles.saidLine} style={{ '--i': index } as CSSProperties}>
                  <span className={styles.speaker}>{index === 0 ? 'Você' : ''}</span>
                  <span lang="en"><span data-typed>{sentence}</span><i className={styles.caret} /></span>
                </p>
              ))}
            </div>
            <div data-fixed className={styles.fixed}>
              <p className={styles.userLine} style={{ '--i': 0 } as CSSProperties}>
                <span className={styles.speaker}>Você</span>
                <span lang="en"><mark>I’d like a</mark> coffee, please. How much <mark>is it</mark>?</span>
              </p>
              <p className={styles.tipLine} style={{ '--i': 1 } as CSSProperties}>
                <Check size={15} strokeWidth={2} />
                <span><em lang="en">“I’d like”</em> pede com educação, e <em lang="en">“is it”</em> fecha a pergunta.</span>
              </p>
              <p className={styles.tutorLine} style={{ '--i': 2 } as CSSProperties}>
                <span className={styles.speaker}>Tutor</span>
                <span lang="en">Sure! Hot or iced?</span>
              </p>
            </div>
            <i data-sweep className={styles.sweep} />
          </div>
        </div>
        <div className={styles.pillDock}>
          <div data-pill data-state="done" data-dot="" className={styles.pill}>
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
