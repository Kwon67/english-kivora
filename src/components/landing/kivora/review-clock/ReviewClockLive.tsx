'use client'

import { memo, useEffect, useRef, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent } from 'react'
import { detent, DIAL_BOX, dialAt, drawFace, nearest, point, turnTo, type Face } from './dial'
import { easeNeedle, EYE_R } from './frame'
import { iso } from './iso-kit'
import { answer, dialAngle, dialShare, easeAngle, formatWait, freshCard, GRADES, PEGS, previewMinutes, TOUR, WORDS, wordSize, type ClockCard } from './model'
import { boxOf, createStage, drawSprite, mixer, spriteOf } from './stage'
import { CAP_TRAVEL, CARD_DROP, HEIGHT, P, PEG_SINK, WIDTH } from './view'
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
const easeOut = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 1.7

/** Compressed time: a minute takes a second, a year under three. The dial is logarithmic, so the sweep is too. */
const sweepTime = (share: number) => 1.1 + 1.6 * share
/** How long the hand takes to a new answer, and how far ahead of it the arrows run. */
const travelTime = (distance: number) => 0.34 + 0.62 * Math.sqrt(distance)
const LEAD = 0.07
const IDLE_RESUME = 6
/** The hand travels on a soft spring, and holds the finger on a tight one. */
const TRAVEL = { omega: 17, zeta: 0.6 }
const HELD = { omega: 46, zeta: 0.92 }
/** Screen distance, in drawing units, of one unit up from the bench. */
const RISE = iso([0, 0, 0], P)[1] - iso([0, 0, 1], P)[1]

type Now =
  | { kind: 'still' }
  | { kind: 'back'; from: number; t: number }
  | { kind: 'run'; from: number; t: number; length: number }
type Wave = { from: number; to: number; head: number; t: number; length: number; alpha: number; chase: boolean; fade: boolean }
type Drag = { id: number; x: number; y: number; moved: boolean; onEye: boolean; from: number; share: number }

const Figure = memo(function Figure({ svg }: { svg: string }) {
  return <div dangerouslySetInnerHTML={{ __html: svg }} />
})

const readoutFor = (word: string, card: ClockCard, due: boolean) => {
  if (due && card.repetitions === 0 && card.learningStep === 0 && card.dueMinutes === 0) return `${word} · palavra nova`
  if (due) return `${word} · hora de revisar`
  return `${word} · volta em ${formatWait(card.dueMinutes)}`
}

const DIAL_STYLE = {
  left: `${(DIAL_BOX.x / WIDTH) * 100}%`, top: `${(DIAL_BOX.y / HEIGHT) * 100}%`,
  width: `${(DIAL_BOX.w / WIDTH) * 100}%`, height: `${(DIAL_BOX.h / HEIGHT) * 100}%`,
}
/** Draws the stretch of a polyline between two shares of its length. */
function stretch(ctx: CanvasRenderingContext2D, line: [number, number][], from: number, to: number) {
  if (to <= from) return
  const lengths = line.slice(1).map(([x, y], i) => Math.hypot(x - line[i]![0], y - line[i]![1]))
  const total = lengths.reduce((sum, length) => sum + length, 0)
  let gone = 0
  ctx.beginPath()
  lengths.forEach((length, i) => {
    const a = Math.max(0, (from * total - gone) / length)
    const b = Math.min(1, (to * total - gone) / length)
    gone += length
    if (a >= 1 || b <= 0) return
    const [x, y] = line[i]!
    const [dx, dy] = [line[i + 1]![0] - x, line[i + 1]![1] - y]
    ctx.moveTo(x + dx * a, y + dy * a)
    ctx.lineTo(x + dx * b, y + dy * b)
  })
  ctx.stroke()
}

/**
 * Moves the review clock. Every number comes from the app's scheduler (see model.ts); this only animates between them.
 * One rAF loop runs while the clock is on screen and repaints small canvases, never the drawing under them.
 */
export default function ReviewClockLive({ svg }: { svg: string }) {
  const box = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const live = useRef<HTMLDivElement>(null)
  const dial = useRef<HTMLDivElement>(null)
  const grip = useRef<HTMLDivElement>(null)
  const readout = useRef<HTMLSpanElement>(null)
  const pills = useRef<(HTMLButtonElement | null)[]>([])
  const api = useRef<{
    press: (index: number) => void
    hover: (index: number | null) => void
    grab: (event: PointerEvent<HTMLDivElement>) => void
    turn: (event: PointerEvent<HTMLDivElement>) => void
    drop: (event: PointerEvent<HTMLDivElement>, answered: boolean) => void
    step: (event: ReactKeyboardEvent<HTMLDivElement>) => void
  } | null>(null)

  useEffect(() => {
    const root = stage.current!
    const q = <T extends Element>(selector: string) => root.querySelector<T>(selector)!
    const all = <T extends Element>(selector: string) => Array.from(root.querySelectorAll<T>(selector))
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const instant = () => reduced.matches
    const canvases = createStage(live.current!)

    // ---- State. The card and word are the truth; everything else eases toward them.
    const start0 = dialShare(0)
    const sim = {
      card: freshCard(),
      word: 0,
      hand: spring(start0, TRAVEL.omega, TRAVEL.zeta),
      /** The hand's way to a new answer. Its spring follows this, so it leaves and arrives softly. */
      travel: null as { from: number; to: number; t: number; length: number } | null,
      trail: start0,
      ease: spring(2.5, 9, 0.55),
      rise: spring(1, 11, 0.86),
      grip: spring(0, 24, 0.5),
      slots: GRADES.map(() => ({ at: start0, size: spring(0, 19, 0.6), hot: 0 })),
      wave: null as Wave | null,
      strike: 1,
      signal: 1,
      now: 0,
      nowMode: { kind: 'still' } as Now,
      due: true,
      lamp: 1,
      pegs: Array.from({ length: PEGS }, () => 0),
      press: GRADES.map(() => 0),
      hold: GRADES.map(() => 0),
      tint: GRADES.map(() => 0),
      picked: null as number | null,
      hovered: null as number | null,
      drag: null as Drag | null,
      overEye: false,
      swapping: false,
      clock: 0,
      timers: [] as { at: number; run: () => void }[],
      tour: { step: 0, wait: -0.5, dirty: false },
      idle: IDLE_RESUME,
      gripAt: -1,
    }
    const later = (delay: number, run: () => void) => sim.timers.push({ at: sim.clock + delay, run })
    const shares = () => GRADES.map(g => dialShare(previewMinutes(sim.card, g.grade)))

    const showReadout = () => {
      // The answer just given speaks first, so the line and the lit pill always say the same wait.
      const text = sim.hovered != null && sim.picked == null
        ? `${GRADES[sim.hovered]!.label}: volta em ${formatWait(previewMinutes(sim.card, GRADES[sim.hovered]!.grade))}`
        : sim.swapping ? 'próxima palavra' : readoutFor(WORDS[sim.word]!, sim.card, sim.due)
      // Into the text node that is there: replacing it counts as a change of structure, and the whole page is re-styled.
      const node = readout.current?.firstChild
      if (node && node.nodeValue !== text) node.nodeValue = text
    }
    const showSlots = (open: boolean) => sim.slots.forEach((slot, i) => {
      if (open) slot.at = shares()[i]!
      // While the word waits, the answer given keeps its socket: the hand has somewhere to land, and stays on it.
      if (!open && sim.picked === i) { slot.at = dialShare(sim.card.dueMinutes); slot.size.to = 1 }
      else slot.size.to = 0
      if (open && !instant()) later(0.05 * i, () => { if (sim.due) slot.size.to = 1 })
      else if (open) slot.size.to = 1
      if (instant()) snap(slot.size)
    })
    const setDue = (due: boolean) => {
      sim.due = due
      sim.rise.to = due ? 1 : 0
      if (instant()) snap(sim.rise)
      showSlots(due)
      showReadout()
    }
    /** The arrows' run from the hand to an answer: a preview while it is only considered, a chase once it is given. */
    const sendWave = (to: number, chase: boolean) => {
      const from = sim.hand.x
      const same = sim.wave && !sim.wave.fade && Math.abs(sim.wave.to - to) < 1e-4
      if (same) { sim.wave!.chase = chase; return }
      const length = travelTime(Math.abs(to - from))
      sim.wave = { from, to, head: instant() ? to : from, t: 0, length: chase ? length : length * 0.7, alpha: 1, chase, fade: false }
    }
    const fadeWave = () => { if (sim.wave && !sim.wave.chase) sim.wave.fade = true }

    const hover = (index: number | null, arrows = true) => {
      if (index === sim.hovered) return
      sim.idle = 0
      sim.hovered = index
      if (index == null || !arrows) fadeWave()
      else sendWave(dialShare(previewMinutes(sim.card, GRADES[index]!.grade)), false)
      pills.current.forEach((pill, i) => pill?.toggleAttribute('data-hover', i === index))
      const said = index ?? 0
      dial.current?.setAttribute('aria-valuenow', String(said + 1))
      dial.current?.setAttribute('aria-valuetext', `${GRADES[said]!.label}: volta em ${formatWait(previewMinutes(sim.card, GRADES[said]!.grade))}`)
      showReadout()
    }
    /** Written straight into the text that is there, in the same frame as the light going out: one repaint, not two. */
    const showWaits = () => pills.current.forEach((pill, i) => {
      const wait = formatWait(previewMinutes(sim.card, GRADES[i]!.grade))
      const text = pill?.lastElementChild?.firstChild
      if (!pill || !text || text.nodeValue === wait) return
      text.nodeValue = wait
      pill.setAttribute('aria-label', `${GRADES[i]!.label}: volta em ${wait}`)
    })
    let pick = 0
    const press = (index: number, byUser: boolean, thrown = false) => {
      if (byUser) {
        sim.idle = 0
        sim.tour.dirty = true
        // A hover that sits on another answer (kept by focus after a click, while a 1–4 key answers) would read as a
        // second selected answer. Only the answer just given stays lit.
        if (sim.hovered != null && sim.hovered !== index) hover(null)
      }
      sim.press[index] = Math.max(sim.press[index]!, instant() ? 1 : 0.6)
      sim.hold[index] = 0.16
      sim.picked = index
      pills.current.forEach((pill, i) => pill?.toggleAttribute('data-pick', i === index))
      const mine = ++pick
      // The pills keep the waits this answer was chosen from while it is lit, then show the ones after it.
      showWaits()
      later(0.6, () => {
        if (mine !== pick) return
        sim.picked = null
        pills.current.forEach(pill => pill?.removeAttribute('data-pick'))
        showWaits()
        showReadout()
      })
      sim.card = answer(sim.card, GRADES[index]!.grade)
      const share = dialShare(sim.card.dueMinutes)
      sim.ease.to = sim.card.easeFactor
      setDue(false)
      if (instant()) {
        sim.hand.to = share
        snap(sim.hand); snap(sim.ease)
        sim.wave = null
        sim.now = 0
        sim.nowMode = { kind: 'still' }
        later(1.6, () => { if (mine === pick) { sim.now = sim.hand.to; setDue(true) } })
        return
      }
      sim.signal = 0
      sim.nowMode = { kind: 'back', from: sim.now, t: 0 }
      Object.assign(sim.hand, TRAVEL)
      const distance = Math.abs(share - sim.hand.x)
      if (thrown || distance < 0.004) {
        // Let go by hand: it springs into the answer with the speed the finger left it. Already there: a small knock.
        sim.travel = null
        sim.wave = null
        sim.hand.to = share
        if (!thrown) sim.hand.v += 0.5
        return
      }
      sendWave(share, true)
      sim.travel = { from: sim.hand.x, to: share, t: -LEAD, length: travelTime(distance) }
      sim.hand.to = sim.hand.x
    }
    /** Next word: the card sinks, its face changes out of sight, and it comes back up as a new card. */
    const swap = () => {
      sim.swapping = true
      sim.picked = null
      sim.hovered = null
      fadeWave()
      pills.current.forEach(pill => pill?.removeAttribute('data-hover'))
      setDue(false)
      const mine = ++pick
      later(instant() ? 0 : 0.5, () => {
        if (mine !== pick) { sim.swapping = false; return }
        sim.word = (sim.word + 1) % WORDS.length
        sim.card = freshCard()
        showWaits()
        sim.ease.to = sim.card.easeFactor
        sim.nowMode = instant() ? { kind: 'still' } : { kind: 'back', from: sim.now, t: 0 }
        if (instant()) { sim.hand.to = 0; snap(sim.hand); snap(sim.ease); sim.now = 0 }
        else sim.travel = { from: sim.hand.x, to: 0, t: 0, length: travelTime(sim.hand.x) }
        later(instant() ? 0 : 0.45, () => { sim.swapping = false; if (mine === pick) setDue(true) })
      })
    }

    // ---- Drawing: each part repaints its own canvas, and only when it changed.
    type Shown = ReturnType<typeof canvases.add>
    let paint: (() => void) | null = null
    const build = () => {
      const css = getComputedStyle(root)
      const token = (name: string) => css.getPropertyValue(name).trim()
      const inks = { ink: token('--k-ink'), olive: token('--k-olive'), oliveDark: token('--k-olive-dark'), lime: token('--k-lime'), limeSoft: token('--k-lime-soft'), paper: token('--k-paper') }
      const part = (name: string) => q<SVGGElement>(`[data-part="${name}"]`)
      const fixed = (value: number) => value.toFixed(2)
      const at = (ctx: CanvasRenderingContext2D, dy: number, draw: () => void) => { ctx.save(); ctx.translate(0, dy); draw(); ctx.restore() }

      const wires = all<SVGPathElement>('[data-part="wires"] .iso-wire path').map(node => (node.getAttribute('d') ?? '').match(/-?[\d.]+ -?[\d.]+/g)!.map(pair => pair.split(' ').map(Number) as [number, number]))
      const wireLayer = canvases.add(boxOf([part('wires')]), (ctx, px) => {
        if (sim.signal >= 1) return
        ctx.strokeStyle = inks.olive
        ctx.lineWidth = 1.8 * px
        // Key to dial, then dial to card: the answer visibly travels before the card goes down.
        wires.forEach((wire, order) => {
          const line = order === 0 ? [...wire].reverse() : wire
          const t = sim.signal * 2.2 - order * 0.9
          stretch(ctx, line, easeInOut(t - 0.3), easeInOut(t))
        })
      })

      const pegNodes = all<SVGGElement>('[data-part="peg"]')
      const pegs = pegNodes.map(node => spriteOf(node))
      const pegClip = new Path2D(q('#kv-clock-pegs path').getAttribute('d')!)
      const pegLayer = canvases.add(boxOf(pegNodes, { top: PEG_SINK * RISE }), (ctx, px) => {
        ctx.save()
        ctx.clip(pegClip)
        pegs.forEach((peg, i) => at(ctx, (1 - sim.pegs[i]!) * PEG_SINK * RISE, () => drawSprite(ctx, peg, px)))
        ctx.restore()
      })

      const cardNode = part('card')
      const cardArt = spriteOf(cardNode)
      const posts = spriteOf(part('posts'))
      const cardClip = new Path2D(q('#kv-clock-card path').getAttribute('d')!)
      const wordNode = q<SVGTextElement>('[data-word]')
      const family = getComputedStyle(wordNode).fontFamily
      const wordFace = (wordNode.getAttribute('transform')!.match(/-?[\d.]+/g) ?? []).map(Number) as [number, number, number, number, number, number]
      const cardLayer = canvases.add(boxOf([part('posts')], { bottom: 2 }), (ctx, px) => {
        ctx.save()
        ctx.clip(cardClip)
        at(ctx, (1 - Math.min(1.05, Math.max(0, sim.rise.x))) * CARD_DROP * RISE, () => {
          drawSprite(ctx, cardArt, px)
          const word = WORDS[sim.word]!
          ctx.transform(...wordFace)
          ctx.font = `italic ${wordSize(word).toFixed(2)}px ${family}`
          ctx.textAlign = 'center'
          ctx.fillStyle = inks.ink
          ctx.fillText(word, 0, 0)
        })
        ctx.restore()
        drawSprite(ctx, posts, px)
      })

      const hub = spriteOf(part('hub'))
      const face: Face = { hand: 0, trail: 0, now: 0, waiting: false, grip: 0, slots: sim.slots.map(() => ({ at: 0, size: 0, hot: 0 })), wave: null, strike: 1 }
      const dialLayer = canvases.add(DIAL_BOX, (ctx, px) => { drawFace(ctx, px, face, inks); drawSprite(ctx, hub, px) })

      const capNodes = all<SVGGElement>('[data-part="key"]').sort((a, b) => Number(a.dataset.index) - Number(b.dataset.index)).map(key => key.querySelector<SVGGElement>('[data-cap]')!)
      const caps = capNodes.map(node => spriteOf(node, '.clock-cap .iso-top'))
      const soft = mixer(caps[0]!.find(ink => ink.tint)?.fill ?? '#fffefa', inks.limeSoft)
      const strong = mixer(inks.limeSoft, inks.lime)
      const capLayers: Shown[] = [...caps.keys()].reverse().map(i => canvases.add(boxOf([capNodes[i]!], { bottom: CAP_TRAVEL * RISE }), (ctx, px) => {
        const tint = sim.tint[i]!
        at(ctx, sim.press[i]! * CAP_TRAVEL * RISE, () => drawSprite(ctx, caps[i]!, px, tint > 1 ? strong(tint - 1) : soft(tint)))
      })).reverse()

      const easeHub = spriteOf(part('ease-hub'))
      const gauge = q<SVGPathElement>('[data-part="ease"]')
      const gaugeBox = boxOf([gauge])
      const reach = Math.max(gaugeBox.w, gaugeBox.h) + 8
      const hubBox = boxOf([part('ease-hub')])
      const gaugeLayer = canvases.add({ x: hubBox.x + hubBox.w / 2 - reach, y: hubBox.y + hubBox.h / 2 - reach, w: reach * 2, h: reach * 2 }, (ctx, px) => {
        ctx.strokeStyle = inks.ink
        ctx.lineWidth = 0.9 * px
        ctx.stroke(new Path2D(easeNeedle(easeAngle(sim.ease.x))))
        drawSprite(ctx, easeHub, px)
      })

      const lampNode = q<SVGGElement>('[data-part="lamp"] .clock-lens')
      // Read unlit: from here on the light is the canvas's.
      part('lamp').removeAttribute('data-due')
      const lamp = spriteOf(lampNode, '.iso-top, .iso-shade')
      const lit = lamp.map(ink => (ink.tint && ink.fill ? mixer(ink.fill, inks.lime) : null))
      const lampLayer = canvases.add(boxOf([lampNode]), (ctx, px) => {
        lamp.forEach((ink, i) => drawSprite(ctx, [ink], px, lit[i]?.(sim.lamp)))
      })

      canvases.resize()
      root.setAttribute('data-live', '')
      paint = () => {
        canvases.show(wireLayer, sim.signal >= 1 ? 'off' : fixed(sim.signal * 10))
        canvases.show(pegLayer, sim.pegs.map(fixed).join())
        canvases.show(cardLayer, `${sim.word} ${sim.rise.x.toFixed(3)}`)
        face.hand = Math.min(1.012, Math.max(-0.012, sim.hand.x))
        face.trail = Math.min(1.012, Math.max(-0.012, sim.trail))
        face.now = sim.now
        face.waiting = !sim.due
        face.grip = sim.grip.x
        face.strike = sim.strike
        face.wave = sim.wave
        sim.slots.forEach((slot, i) => { const shown = face.slots[i]!; shown.at = slot.at; shown.size = slot.size.x; shown.hot = slot.hot })
        const wave = sim.wave ? `${sim.wave.to} ${sim.wave.head.toFixed(4)} ${sim.wave.alpha.toFixed(2)}` : ''
        canvases.show(dialLayer, `${face.hand.toFixed(5)} ${face.trail.toFixed(4)} ${face.now.toFixed(5)} ${sim.due} ${face.grip.toFixed(3)} ${face.strike.toFixed(3)} ${wave} ${face.slots.map(s => `${s.at.toFixed(4)}${s.size.toFixed(3)}${s.hot.toFixed(2)}`).join()}`)
        capLayers.forEach((layer, i) => canvases.show(layer, `${sim.press[i]!.toFixed(3)} ${sim.tint[i]!.toFixed(2)}`))
        canvases.show(gaugeLayer, sim.ease.x.toFixed(3))
        canvases.show(lampLayer, sim.lamp.toFixed(2))
        // The finger's target follows the ring once the hand rests, so grabbing it never scrolls the page.
        if (!sim.drag && Math.abs(sim.hand.v) < 0.02 && Math.abs(sim.gripAt - sim.hand.x) > 1e-3 && grip.current) {
          sim.gripAt = sim.hand.x
          const [x, y] = point(dialAngle(sim.hand.x), EYE_R)
          grip.current.style.left = `${((x - DIAL_BOX.x) / DIAL_BOX.w * 100).toFixed(2)}%`
          grip.current.style.top = `${((y - DIAL_BOX.y) / DIAL_BOX.h * 100).toFixed(2)}%`
        }
      }
    }

    // ---- The idle tour: one word through a week of reviews, then the next word.
    const tour = (dt: number) => {
      if (instant() || sim.idle < IDLE_RESUME || sim.hovered != null || sim.drag) return
      if (sim.tour.dirty) { sim.tour.dirty = false; sim.tour.step = 0; sim.tour.wait = -0.4; swap(); return }
      if (!sim.due || sim.rise.x < 0.9) return
      sim.tour.wait += dt
      if (sim.tour.step >= TOUR.length) {
        if (sim.tour.wait > 1.6) { sim.tour.step = 0; sim.tour.wait = 0; swap() }
        return
      }
      if (sim.tour.wait > 0.95) {
        sim.tour.wait = 0
        press(GRADES.findIndex(g => g.grade === TOUR[sim.tour.step]), false)
        sim.tour.step += 1
      }
    }

    const tick = (dt: number) => {
      sim.clock += dt
      sim.idle += dt
      const due = sim.timers.filter(timer => timer.at <= sim.clock)
      sim.timers = sim.timers.filter(timer => timer.at > sim.clock)
      due.forEach(timer => timer.run())

      const travel = sim.travel
      if (travel) {
        travel.t += dt
        sim.hand.to = travel.from + (travel.to - travel.from) * easeInOut(travel.t / travel.length)
        if (travel.t >= travel.length) { sim.hand.to = travel.to; sim.travel = null }
      }
      const wave = sim.wave
      if (wave) {
        wave.t += dt
        wave.head = wave.from + (wave.to - wave.from) * (instant() ? 1 : easeOut(wave.t / wave.length) * 1.12)
        wave.alpha = follow(wave.alpha, wave.fade ? 0 : 1, 14, dt)
        if ((wave.fade && wave.alpha === 0) || (wave.chase && !sim.travel && Math.abs(sim.hand.x - wave.to) < 0.01)) sim.wave = null
      }
      const mode = sim.nowMode
      if (mode.kind === 'back') {
        mode.t += dt
        sim.now = mode.from * (1 - easeInOut(mode.t / 0.45))
        if (mode.t >= 0.45 && !sim.travel) { sim.now = 0; sim.nowMode = { kind: 'run', from: 0, t: 0, length: sweepTime(sim.hand.to) } }
      } else if (mode.kind === 'run') {
        mode.t += dt
        const end = sim.drag ? sim.drag.from : sim.hand.to
        sim.now = mode.from + (end - mode.from) * easeInOut(mode.length ? mode.t / mode.length : 1)
        if (mode.t >= mode.length) {
          sim.now = end
          sim.nowMode = { kind: 'still' }
          // Time catches the hand: a knock, a ring, and the card comes up.
          if (!sim.drag) { sim.hand.v += 0.32; sim.strike = 0 }
          if (!sim.swapping) setDue(true)
        }
      }
      const drag = sim.drag
      if (drag) {
        const stops = shares()
        if (drag.moved) sim.hand.to = detent(drag.share, stops)
        if (instant()) snap(sim.hand)
      }
      sim.grip.to = drag ? 1 : sim.overEye ? 0.55 : 0
      for (const s of [sim.hand, sim.ease, sim.rise, sim.grip, ...sim.slots.map(slot => slot.size)]) { if (instant()) snap(s); else stepSpring(s, dt) }
      sim.trail = instant() ? sim.hand.x : follow(sim.trail, sim.hand.x, 20, dt)
      sim.strike = Math.min(1, sim.strike + dt / 0.6)
      sim.signal = Math.min(1, sim.signal + dt / 0.7)
      sim.lamp = instant() ? Number(sim.due) : follow(sim.lamp, sim.due ? 1 : 0, 11, dt)
      const reps = Math.min(PEGS, sim.card.repetitions)
      GRADES.forEach((_, i) => {
        const on = sim.hovered === i
        const slot = sim.slots[i]!
        slot.hot = instant() ? Number(on) : follow(slot.hot, on ? 1 : 0, 18, dt)
        sim.tint[i] = instant() ? (sim.picked === i ? 2 : Number(on)) : follow(sim.tint[i]!, sim.picked === i ? 2 : on ? 1 : 0, 16, dt)
        // Pressed for a moment, held a little way down while the hand is over it, and back up.
        const down = sim.hold[i]! > 0 ? 1 : drag && on ? 0.4 : 0
        sim.hold[i] = Math.max(0, sim.hold[i]! - dt)
        sim.press[i] = instant() ? down : follow(sim.press[i]!, down, down ? 34 : 15, dt)
      })
      sim.pegs = sim.pegs.map((peg, i) => instant() ? (i < reps ? 1 : 0) : follow(peg, i < reps ? 1 : 0, 9 - i * 0.4, dt))
      tour(dt)
      paint?.()
    }

    let frame = 0
    let previous = 0
    const loop = (time: number) => {
      const dt = previous ? Math.min(1 / 20, (time - previous) / 1000) : 1 / 60
      previous = time
      tick(dt)
      frame = requestAnimationFrame(loop)
    }
    const start = () => { if (!frame) { previous = 0; frame = requestAnimationFrame(loop) } }
    const stop = () => { cancelAnimationFrame(frame); frame = 0 }

    let opened = false
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) { stop(); return }
      if (!opened) { opened = true; build(); showSlots(true) }
      start()
    }, { rootMargin: '160px 0px' })
    watch.observe(root)
    const sized = new ResizeObserver(() => { if (paint) { canvases.resize(); paint() } })
    sized.observe(root)
    // The word's serif may land after the first paint, and iOS may drop a canvas while the tab is away.
    const again = () => { canvases.forget(); paint?.() }
    document.fonts?.ready.then(again)
    const back = () => { if (!document.hidden) again() }
    document.addEventListener('visibilitychange', back)

    // ---- Turning the hand.
    const place = (event: PointerEvent<HTMLDivElement>) => {
      const rect = root.getBoundingClientRect()
      const scale = WIDTH / rect.width
      return dialAt((event.clientX - rect.left) * scale, (event.clientY - rect.top) * scale)
    }
    const isEye = (event: PointerEvent<HTMLDivElement>) => event.target === grip.current
    const settle = () => { Object.assign(sim.hand, TRAVEL); dial.current?.removeAttribute('data-held') }
    api.current = {
      press: index => press(index, true),
      hover: index => { if (!sim.drag) hover(index) },
      grab: event => {
        if (sim.drag || event.button !== 0 || sim.swapping) return
        const { angle } = place(event)
        sim.idle = 0
        sim.drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, onEye: isEye(event), from: sim.travel?.to ?? sim.hand.to, share: turnTo(sim.hand.x, angle) }
      },
      turn: event => {
        const drag = sim.drag
        if (!drag) { sim.overEye = event.pointerType === 'mouse' && isEye(event); return }
        if (event.pointerId !== drag.id) return
        sim.idle = 0
        drag.share = turnTo(drag.share, place(event).angle)
        if (!drag.moved) {
          // A finger on the open face may be starting a scroll: the browser takes that back within a few pixels.
          if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < (event.pointerType === 'touch' && !drag.onEye ? 12 : 4)) return
          drag.moved = true
          event.currentTarget.setPointerCapture(event.pointerId)
          Object.assign(sim.hand, HELD)
          dial.current?.setAttribute('data-held', '')
          // Taking the hand while a word still waits lets the rest of its time go by at once.
          if (sim.travel) { sim.travel = null }
          sim.wave = null
          if (!sim.due) sim.nowMode = { kind: 'run', from: sim.now, t: 0, length: instant() ? 0 : 0.22 }
        }
        const index = nearest(drag.share, shares())
        if (index !== sim.hovered) {
          hover(index, false)
          sim.grip.v += 5
          if (event.pointerType === 'touch') navigator.vibrate?.(6)
        }
      },
      drop: (event, answered) => {
        const drag = sim.drag
        if (!drag || event.pointerId !== drag.id) return
        sim.drag = null
        sim.idle = 0
        settle()
        const index = nearest(drag.share, shares())
        if (answered && drag.moved) { hover(null, false); press(index, true, true) }
        else if (answered && !drag.onEye) press(index, true)
        else { sim.hand.to = drag.from; hover(null) }
      },
      step: event => {
        const way = ['ArrowRight', 'ArrowUp'].includes(event.key) ? 1 : ['ArrowLeft', 'ArrowDown'].includes(event.key) ? -1 : 0
        if (way) { event.preventDefault(); hover(sim.hovered == null ? (way > 0 ? 0 : GRADES.length - 1) : Math.min(GRADES.length - 1, Math.max(0, sim.hovered + way))) }
        else if ((event.key === 'Enter' || event.key === ' ') && sim.hovered != null) { event.preventDefault(); if (!event.repeat) { const index = sim.hovered; hover(null); press(index, true) } }
      },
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
      if (sim.drag) return
      // Like a click, the answer takes the focus when it sits on another answer, so its ring doesn't stay lit there.
      const focused = pills.current.findIndex(pill => pill != null && pill === document.activeElement)
      if (focused >= 0 && focused !== index) pills.current[index]?.focus({ preventScroll: true })
      press(index, true)
    }
    window.addEventListener('keydown', onKey)

    showReadout()
    return () => {
      stop(); watch.disconnect(); sized.disconnect(); canvases.clear()
      root.removeAttribute('data-live')
      window.removeEventListener('keydown', onKey)
      document.removeEventListener('visibilitychange', back)
      api.current = null
    }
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
        onPointerMove={event => { if (event.pointerType === 'mouse') api.current?.hover(keyOf(event)) }}
        onPointerLeave={() => api.current?.hover(null)}
        onClick={event => {
          const key = (event.target as Element).closest?.('[data-part="key"]') as SVGGElement | null
          if (key) api.current?.press(Number(key.dataset.index))
        }}
      >
        <Figure svg={svg} />
        <div ref={live} className={styles.layers} aria-hidden="true" />
        <div
          ref={dial}
          className={styles.dial}
          style={DIAL_STYLE}
          role="slider"
          tabIndex={0}
          aria-label="Ponteiro da revisão: gire até uma resposta e solte"
          aria-valuemin={1}
          aria-valuemax={GRADES.length}
          aria-valuenow={1}
          aria-valuetext={`${GRADES[0].label}: volta em ${formatWait(previewMinutes(freshCard(), GRADES[0].grade))}`}
          onPointerDown={event => api.current?.grab(event)}
          onPointerMove={event => api.current?.turn(event)}
          onPointerUp={event => api.current?.drop(event, true)}
          onPointerCancel={event => api.current?.drop(event, false)}
          onKeyDown={event => api.current?.step(event)}
          onBlur={() => api.current?.hover(null)}
        >
          <div ref={grip} className={styles.grip} />
        </div>
      </div>
      <div className={styles.foot}>
        <span className={styles.hint}>Arraste o ponteiro ou toque numa tecla<span className={styles.keysHint}> (1–4)</span></span>
        <span className={styles.readout} ref={readout}>{readoutFor(WORDS[0], freshCard(), true)}</span>
      </div>
      <ul className={styles.grades} aria-label="Responder a palavra">
        {GRADES.map((grade, index) => {
          const wait = formatWait(previewMinutes(freshCard(), grade.grade))
          return (
            <li key={grade.grade}>
              <button
                type="button"
                className={styles.grade}
                ref={node => { pills.current[index] = node }}
                aria-label={`${grade.label}: volta em ${wait}`}
                aria-keyshortcuts={String(index + 1)}
                onClick={() => api.current?.press(index)}
                onPointerEnter={event => { if (event.pointerType === 'mouse') api.current?.hover(index) }}
                onPointerLeave={() => api.current?.hover(null)}
                onFocus={event => { if (event.currentTarget.matches(':focus-visible')) api.current?.hover(index) }}
                onBlur={() => api.current?.hover(null)}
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
