'use client'

import { memo, useEffect, useRef, useState, type PointerEvent } from 'react'
import { useLandingLite } from '../../useLandingLite'
import { translateAlong } from './iso-kit'
import { countdownPath, easeNeedle, ghostPath, handPath, nowPath, nowTip } from './frame'
import { answer, dialAngle, dialShare, easeAngle, formatWait, freshCard, GRADES, PEGS, previewMinutes, TOUR, WORDS, wordSize, type ClockCard } from './model'
import { CAP_TRAVEL, CARD_DROP, P, PEG_SINK } from './view'
import styles from './ReviewClock.module.css'

type Spring = { x: number; v: number; to: number; omega: number; zeta: number }
const spring = (x: number, omega: number, zeta: number): Spring => ({ x, v: 0, to: x, omega, zeta })

/** Semi-implicit Euler in small steps, so a long frame never makes a spring explode. */
function stepSpring(s: Spring, dt: number) {
  const steps = Math.max(1, Math.ceil(dt / (1 / 240)))
  const h = dt / steps
  for (let i = 0; i < steps; i++) {
    s.v += (-s.omega * s.omega * (s.x - s.to) - 2 * s.zeta * s.omega * s.v) * h
    s.x += s.v * h
  }
  if (Math.abs(s.x - s.to) < 1e-4 && Math.abs(s.v) < 1e-3) { s.x = s.to; s.v = 0 }
}
const snap = (s: Spring) => { s.x = s.to; s.v = 0 }
const follow = (value: number, target: number, rate: number, dt: number) => {
  const next = target + (value - target) * Math.exp(-rate * dt)
  return Math.abs(next - target) < 1e-3 ? target : next
}
const easeInOut = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)))
const round = (value: number) => Math.round(value * 100) / 100

/** Compressed time: a minute takes a second, a year under three. The dial is logarithmic, so the sweep is too. */
const sweepTime = (share: number) => 1.1 + 1.6 * share
const IDLE_RESUME = 6

type Now =
  | { kind: 'still' }
  | { kind: 'back'; from: number; t: number }
  | { kind: 'run'; t: number; length: number }

const Figure = memo(function Figure({ svg }: { svg: string }) {
  return <div dangerouslySetInnerHTML={{ __html: svg }} />
})

const readoutFor = (word: string, card: ClockCard, due: boolean) => {
  if (due && card.repetitions === 0 && card.learningStep === 0 && card.dueMinutes === 0) return `${word} · palavra nova`
  if (due) return `${word} · hora de revisar`
  return `${word} · volta em ${formatWait(card.dueMinutes)}`
}

/**
 * Moves the review clock. Every number comes from the app's scheduler (see model.ts); this only
 * animates between them. One rAF loop writes attributes on the SVG and stops when offscreen.
 */
export default function ReviewClockLive({ svg }: { svg: string }) {
  const lite = useLandingLite()
  const box = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const readout = useRef<HTMLSpanElement>(null)
  const pills = useRef<(HTMLButtonElement | null)[]>([])
  const [card, setCard] = useState<ClockCard>(freshCard)
  const api = useRef<{ press: (index: number, byUser: boolean) => void; hover: (index: number | null, byUser: boolean) => void} | null>(null)
  const liteRef = useRef(lite)
  liteRef.current = lite

  useEffect(() => {
    const root = stage.current!
    const q = <T extends Element>(selector: string) => root.querySelector<T>(selector)!
    const el = {
      hand: q<SVGPathElement>('[data-part="hand"]'),
      now: q<SVGPathElement>('[data-part="now"]'),
      tip: q<SVGCircleElement>('[data-part="now-tip"]'),
      countdown: q<SVGPathElement>('[data-part="countdown"]'),
      ghost: q<SVGPathElement>('[data-part="ghost"]'),
      ease: q<SVGPathElement>('[data-part="ease"]'),
      card: q<SVGGElement>('[data-part="card"]'),
      word: q<SVGTextElement>('[data-word]'),
      lamp: q<SVGGElement>('[data-part="lamp"]'),
      pegs: Array.from(root.querySelectorAll<SVGGElement>('[data-part="peg"]')),
      keys: Array.from(root.querySelectorAll<SVGGElement>('[data-part="key"]')).sort((a, b) => Number(a.dataset.index) - Number(b.dataset.index)),
    }
    const caps = el.keys.map(key => key.querySelector<SVGGElement>('[data-cap]')!)
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const instant = () => reduced.matches || liteRef.current

    // ---- State. The card and word are the truth; everything else eases toward them.
    const sim = {
      card: freshCard(),
      word: 0,
      hand: spring(0, 13, 0.62),
      ease: spring(2.5, 9, 0.55),
      rise: spring(1, 11, 0.86),
      now: 0,
      nowMode: { kind: 'still' } as Now,
      due: true,
      pegs: Array.from({ length: PEGS }, () => 0),
      press: GRADES.map(() => 0),
      hold: GRADES.map(() => 0),
      ghost: null as number | null,
      hovered: null as number | null,
      hoverByUser: false,
      swapping: false,
      clock: 0,
      timers: [] as { at: number; run: () => void }[],
      tour: { step: 0, wait: -1.4, dirty: false, armed: false },
      idle: IDLE_RESUME,
      visible: false,
    }
    const last = new Map<Element, string>()
    const write = (node: Element, name: string, value: string) => {
      const key = `${name}`
      if (last.get(node) === key + value) return
      last.set(node, key + value)
      node.setAttribute(name, value)
    }
    const later = (delay: number, run: () => void) => sim.timers.push({ at: sim.clock + delay, run })

    const showReadout = () => {
      const text = sim.hovered != null
        ? `${GRADES[sim.hovered]!.label}: volta em ${formatWait(previewMinutes(sim.card, GRADES[sim.hovered]!.grade))}`
        : sim.swapping ? 'próxima palavra' : readoutFor(WORDS[sim.word], sim.card, sim.due)
      if (readout.current && readout.current.textContent !== text) readout.current.textContent = text
    }
    const setDue = (due: boolean) => {
      sim.due = due
      sim.rise.to = due ? 1 : 0
      if (due) el.lamp.setAttribute('data-due', '')
      else el.lamp.removeAttribute('data-due')
      if (instant()) snap(sim.rise)
      showReadout()
    }
    const signal = () => {
      root.removeAttribute('data-signal')
      void root.getBoundingClientRect()
      root.setAttribute('data-signal', '')
      later(0.75, () => root.removeAttribute('data-signal'))
    }
    const hover = (index: number | null, byUser: boolean) => {
      if (byUser) { sim.idle = 0; sim.hoverByUser = index != null }
      else if (sim.hoverByUser) return
      sim.hovered = index
      sim.ghost = index == null ? null : dialShare(previewMinutes(sim.card, GRADES[index]!.grade))
      el.keys.forEach((key, i) => key.toggleAttribute('data-hover', i === index))
      pills.current.forEach((pill, i) => pill?.toggleAttribute('data-hover', i === index))
      showReadout()
    }
    let pick = 0
    const press = (index: number, byUser: boolean) => {
      if (byUser) {
        sim.idle = 0
        sim.tour.dirty = true
        // A hover that sits on another answer (kept by focus after a click, while a 1–4 key answers) would read as a
        // second selected answer. Only the answer just given stays lit.
        if (sim.hovered != null && sim.hovered !== index) hover(null, true)
      }
      const grade = GRADES[index]!.grade
      sim.press[index] = 1
      sim.hold[index] = 0.14
      el.keys.forEach((key, i) => key.toggleAttribute('data-pick', i === index))
      pills.current.forEach((pill, i) => pill?.toggleAttribute('data-pick', i === index))
      const mine = ++pick
      later(0.5, () => {
        if (mine !== pick) return
        el.keys.forEach(key => key.removeAttribute('data-pick'))
        pills.current.forEach(pill => pill?.removeAttribute('data-pick'))
      })
      if (!instant()) signal()
      sim.card = answer(sim.card, grade)
      setCard(sim.card)
      const share = dialShare(sim.card.dueMinutes)
      sim.hand.to = share
      sim.ease.to = sim.card.easeFactor
      if (sim.hovered != null && !byUser) hover(null, false)
      else if (sim.hovered != null) sim.ghost = dialShare(previewMinutes(sim.card, GRADES[sim.hovered]!.grade))
      setDue(false)
      if (instant()) {
        snap(sim.hand); snap(sim.ease)
        sim.now = 0
        sim.nowMode = { kind: 'still' }
        later(1.6, () => { sim.now = sim.hand.to; setDue(true) })
      } else {
        sim.nowMode = { kind: 'back', from: sim.now, t: 0 }
      }
    }
    /** Next word: the card sinks, its face changes out of sight, and it comes back up as a new card. */
    const swap = () => {
      sim.swapping = true
      sim.hovered = null
      setDue(false)
      later(instant() ? 0 : 0.55, () => {
        sim.word = (sim.word + 1) % WORDS.length
        const word = WORDS[sim.word]
        el.word.textContent = word
        el.word.setAttribute('font-size', wordSize(word).toFixed(2))
        sim.card = freshCard()
        setCard(sim.card)
        sim.hand.to = 0
        sim.ease.to = sim.card.easeFactor
        sim.nowMode = instant() ? { kind: 'still' } : { kind: 'back', from: sim.now, t: 0 }
        if (instant()) { snap(sim.hand); snap(sim.ease); sim.now = 0 }
        later(instant() ? 0 : 0.45, () => { sim.swapping = false; setDue(true) })
      })
    }

    // ---- Drawing: only what moved.
    const draw = () => {
      const hand = dialAngle(Math.min(1.012, Math.max(-0.012, sim.hand.x)))
      const now = dialAngle(sim.now)
      write(el.hand, 'd', handPath(round(hand * 1000) / 1000))
      write(el.now, 'd', nowPath(round(now * 1000) / 1000))
      const tip = nowTip(now)
      write(el.tip, 'cx', round(tip[0]).toString())
      write(el.tip, 'cy', round(tip[1]).toString())
      write(el.countdown, 'd', sim.due ? '' : countdownPath(now, hand))
      write(el.ghost, 'd', sim.ghost == null ? '' : ghostPath(dialAngle(sim.ghost)))
      write(el.ease, 'd', easeNeedle(round(easeAngle(sim.ease.x) * 1000) / 1000))
      write(el.card, 'transform', translateAlong(P, [0, 0, -(1 - Math.min(1.05, Math.max(0, sim.rise.x))) * CARD_DROP]))
      sim.pegs.forEach((peg, i) => write(el.pegs[i]!, 'transform', translateAlong(P, [0, 0, -(1 - peg) * PEG_SINK])))
      sim.press.forEach((depth, i) => write(caps[i]!, 'transform', translateAlong(P, [0, 0, -depth * CAP_TRAVEL])))
    }

    // ---- The idle tour: one word through a week of reviews, then the next word.
    const tour = (dt: number) => {
      const auto = !instant() && sim.idle >= IDLE_RESUME
      if (!auto) { if (sim.tour.armed && !sim.hoverByUser) { hover(null, false); sim.tour.armed = false } return }
      if (sim.tour.dirty) { sim.tour.dirty = false; sim.tour.step = 0; sim.tour.wait = -0.4; swap(); return }
      if (!sim.due || sim.rise.x < 0.9) return
      sim.tour.wait += dt
      if (sim.tour.step >= TOUR.length) {
        if (sim.tour.wait > 1.6) { sim.tour.step = 0; sim.tour.wait = 0; swap() }
        return
      }
      const index = GRADES.findIndex(g => g.grade === TOUR[sim.tour.step])
      if (sim.tour.wait > 0.35 && !sim.tour.armed) { hover(index, false); sim.tour.armed = true }
      if (sim.tour.wait > 1.25) {
        sim.tour.armed = false
        sim.tour.wait = 0
        sim.tour.step += 1
        press(index, false)
      }
    }

    const tick = (dt: number) => {
      sim.clock += dt
      sim.idle += dt
      const due = sim.timers.filter(timer => timer.at <= sim.clock)
      sim.timers = sim.timers.filter(timer => timer.at > sim.clock)
      due.forEach(timer => timer.run())

      for (const s of [sim.hand, sim.ease, sim.rise]) { if (instant()) snap(s); else stepSpring(s, dt) }
      const mode = sim.nowMode
      if (mode.kind === 'back') {
        mode.t += dt
        sim.now = mode.from * (1 - easeInOut(mode.t / 0.45))
        if (mode.t >= 0.45) { sim.now = 0; sim.nowMode = { kind: 'run', t: 0, length: sweepTime(sim.hand.to) } }
      } else if (mode.kind === 'run') {
        mode.t += dt
        sim.now = sim.hand.to * easeInOut(mode.t / mode.length)
        if (mode.t >= mode.length) { sim.now = sim.hand.to; sim.nowMode = { kind: 'still' }; setDue(true) }
      }
      const reps = Math.min(PEGS, sim.card.repetitions)
      sim.pegs = sim.pegs.map((peg, i) => instant() ? (i < reps ? 1 : 0) : follow(peg, i < reps ? 1 : 0, 9 - i * 0.4, dt))
      sim.press = sim.press.map((depth, i) => {
        if (sim.hold[i]! > 0) { sim.hold[i]! -= dt; return depth }
        return instant() ? 0 : follow(depth, 0, 16, dt)
      })
      tour(dt)
      draw()
    }

    let frame = 0
    let previous = 0
    const loop = (time: number) => {
      const dt = previous ? Math.min(1 / 30, (time - previous) / 1000) : 1 / 60
      previous = time
      tick(dt)
      frame = requestAnimationFrame(loop)
    }
    const start = () => { if (!frame) { previous = 0; frame = requestAnimationFrame(loop) } }
    const stop = () => { cancelAnimationFrame(frame); frame = 0 }

    const watch = new IntersectionObserver(([entry]) => {
      sim.visible = Boolean(entry?.isIntersecting)
      if (sim.visible) start()
      else stop()
    }, { rootMargin: '80px 0px' })
    watch.observe(root)

    api.current = {
      press,
      hover,
    }

    // 1–4 answer from anywhere on the page while the clock is on screen, not only when focus is already inside it.
    // Never while typing, inside a dialog or when another part of the page already used the key (the Blitz board).
    const onKey = (event: KeyboardEvent) => {
      const index = ['1', '2', '3', '4'].indexOf(event.key)
      if (index < 0 || event.defaultPrevented || event.repeat || event.altKey || event.metaKey || event.ctrlKey) return
      const target = event.target instanceof Element ? event.target : null
      if (target?.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], dialog')) return
      const rect = box.current?.getBoundingClientRect()
      if (!rect || rect.bottom <= 0 || rect.top >= window.innerHeight) return
      event.preventDefault()
      // Like a click, the answer takes the focus when it sits on another answer, so its ring doesn't stay lit there.
      const focused = pills.current.findIndex(pill => pill != null && pill === document.activeElement)
      if (focused >= 0 && focused !== index) pills.current[index]?.focus({ preventScroll: true })
      press(index, true)
    }
    window.addEventListener('keydown', onKey)

    showReadout()
    return () => { stop(); watch.disconnect(); window.removeEventListener('keydown', onKey); api.current = null }
  }, [])

  const keyOf = (event: PointerEvent<HTMLDivElement>) => {
    const key = (event.target as Element).closest?.('[data-part="key"]') as SVGGElement | null
    return key ? Number(key.dataset.index) : null
  }
  return (
    <div ref={box} className={styles.window} data-rise=".15">
      <div className={styles.bar}>
        <i /><i /><i />
        <span className={styles.barTitle}>Relógio da revisão</span>
        <span className={styles.live}>ao vivo</span>
      </div>
      <div
        ref={stage}
        className={styles.stage}
        onPointerMove={event => { if (event.pointerType === 'mouse') api.current?.hover(keyOf(event), true) }}
        onPointerLeave={() => api.current?.hover(null, true)}
        onClick={event => {
          const key = (event.target as Element).closest?.('[data-part="key"]') as SVGGElement | null
          if (key) api.current?.press(Number(key.dataset.index), true)
        }}
      >
        <Figure svg={svg} />
      </div>
      <div className={styles.foot}>
        <span className={styles.hint}>Toque numa tecla<span className={styles.keysHint}> ou use 1–4</span></span>
        <span className={styles.readout} ref={readout}>{readoutFor(WORDS[0], freshCard(), true)}</span>
      </div>
      <ul className={styles.grades} aria-label="Responder a palavra">
        {GRADES.map((grade, index) => {
          const wait = formatWait(previewMinutes(card, grade.grade))
          return (
            <li key={grade.grade}>
              <button
                type="button"
                className={styles.grade}
                ref={node => { pills.current[index] = node }}
                aria-label={`${grade.label}: volta em ${wait}`}
                aria-keyshortcuts={String(index + 1)}
                onClick={() => api.current?.press(index, true)}
                onPointerEnter={event => { if (event.pointerType === 'mouse') api.current?.hover(index, true) }}
                onPointerLeave={() => api.current?.hover(null, true)}
                onFocus={() => api.current?.hover(index, true)}
                onBlur={() => api.current?.hover(null, true)}
              >
                {grade.label}
                <span>{wait}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
