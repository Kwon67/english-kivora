'use client'

import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { gsap } from '@/lib/gsap'
import { BEND_SHARE, culmPoint, GROUND_Y, PANDA_REST, PANDA_START, SEGMENT_H, SEGMENTS } from '@/features/explore/lib/bambooGeometry'
import { bambooIsStill, createBambooSim, hitBamboo, settleBamboo, stepBamboo } from '@/features/explore/lib/bambooSim'
import { GRIP, HIP, NECK, SHOULDER } from './BambooPanda'

/** What Bambu says, from calm to hanging by one paw. */
const LINES = {
  hint: ['Tap the bamboo!', 'Toque no bambu'],
  hey: ['Hey!', 'Ei!'],
  whoa: ['Whoa!', 'Opa!'],
  hold: ['Hold on!', 'Segura firme!'],
  almost: ['Almost!', 'Quase!'],
  phew: ['Phew! Still here.', 'Ufa! Continuo aqui.'],
  again: ['Again?', 'De novo?'],
} as const
type Line = keyof typeof LINES

const CLIMB_SECONDS = 2.7
const DEG = 180 / Math.PI
type Falling = { node: SVGGElement; on: boolean; x: number; y: number; vx: number; vy: number; turn: number; spin: number; phase: number; age: number; ground: number }

/** Something that hangs from the culm. The longer it is, the slower it answers. `reach` is as far as it ever turns. */
type Sway = { node: SVGGElement; pivot: string; pace: number; damping: number; drag: number; reach: number; turn: number; speed: number; drawn: number }
const sway = (node: SVGGElement, pace: number, damping: number, drag: number, reach: number): Sway => (
  { node, pivot: `${node.dataset.x ?? 0} ${node.dataset.y ?? 0}`, pace, damping, drag, reach, turn: 0, speed: 0, drawn: 0 }
)
const swayStep = (part: Sway, push: number, dt: number) => {
  part.speed += (-part.pace * part.pace * (part.turn + push * part.drag) - 2 * part.damping * part.pace * part.speed) * dt
  part.turn += part.speed * dt
}
const swayDraw = (part: Sway) => {
  if (Math.abs(part.turn - part.drawn) < 0.0008) return
  part.drawn = part.turn
  part.node.setAttribute('transform', `rotate(${(Math.tanh(part.turn / part.reach) * part.reach * DEG).toFixed(2)} ${part.pivot})`)
}

/**
 * O bambu fica no fim da home, então ele cresce e o panda sobe quando aparecem na tela. Depois, cada toque é um tapa:
 * o bambu balança, caem folhas e o panda se agarra. A física está em bambooSim.ts; aqui ela vira atributos do svg.
 *
 * Um único laço de quadros, que só existe enquanto algo se mexe e o bambu está na tela. Sem JavaScript, ou com
 * movimento reduzido, bambu e panda aparecem prontos e parados.
 */
export default function BambooPlay({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const hit = useRef<((side: -1 | 1) => void) | null>(null)
  const presses = useRef(new Map<number, { x: number; y: number }>())
  const [line, setLine] = useState<Line>('hint')

  useLayoutEffect(() => {
    const element = root.current
    if (!element) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (reduced.matches || !('IntersectionObserver' in window)) {
      element.dataset.play = 'true'
      hit.current = () => setLine((current) => (current === 'hey' ? 'whoa' : 'hey'))
      return () => { hit.current = null }
    }

    const all = (name: string) => [...element.querySelectorAll<SVGGElement>(`[data-k='${name}']`)]
    const one = (name: string) => element.querySelector<SVGGElement>(`[data-k='${name}']`)
    const segments = all('segment')
    // Each twig and each leaf is a spring of its own, so they trail behind the culm and settle one after the other.
    const sprigs = all('sprig').map((node, i) => sway(node, 12.5 + (i % 3) * 1.5, 0.3, 0.13, 0.3))
    const leaves = all('leaf').map((node, i) => sway(node, 720 / (Number(node.dataset.l) + (i % 4) * 5), 0.17, 0.2, 0.5))
    const panda = one('panda'), swing = one('swing'), head = one('head'), gasp = one('gasp'), sweat = one('sweat')
    const armLow = one('arm-low'), armTop = one('arm-top'), legFar = one('leg-far'), legNear = one('leg-near')
    const eyes = panda?.querySelector<SVGGElement>("[data-c='eyes']")
    const smile = panda?.querySelector<SVGPathElement>("[data-p='mouth']")
    const falling: Falling[] = all('fall').map((node) => ({ node, on: false, x: 0, y: 0, vx: 0, vy: 0, turn: 0, spin: 0, phase: 0, age: 0, ground: 0 }))

    const sim = createBambooSim()
    let climb = 1
    let running = false
    let onScreen = false
    let blinkAt = 2
    let slipsSeen = 0
    let said: Line = 'hint'
    let saidAt = 0
    let nextLeaf = 0
    let fidgets = 0
    let fidget: gsap.core.Tween | undefined

    /** At rest, now and then, it blinks and settles its weight. A handful of times, then it stays still. */
    function restAWhile() {
      fidget?.kill()
      if (fidgets >= 6) return
      fidget = gsap.delayedCall(4.5 + Math.random() * 3, () => {
        fidgets += 1
        sim.swingV += 0.55
        sim.bendV += 0.08
        blinkAt = sim.time
        run()
      })
    }

    const say = (next: Line) => {
      if (next === said) return
      said = next
      saidAt = sim.time
      setLine(next)
    }

    function drop(count: number) {
      for (let i = 0; i < count; i++) {
        const leaf = falling[nextLeaf]
        nextLeaf = (nextLeaf + 1) % falling.length
        // From a ring in the upper half, where the leaves are, on whichever side.
        const from = culmPoint(SEGMENT_H * (2 + Math.random() * 4.2), sim.bend)
        const side = Math.random() < 0.5 ? -1 : 1
        Object.assign(leaf, {
          on: true, age: 0, x: from.x + side * (24 + Math.random() * 66), y: from.y - 10 - Math.random() * 30,
          vx: sim.bendV * 26 + side * Math.random() * 34, vy: -30 - Math.random() * 40 * (0.4 + sim.effort), turn: Math.random() * 360,
          spin: (Math.random() - 0.5) * 220, phase: Math.random() * 6.3, ground: GROUND_Y - 6 + Math.random() * 34,
        })
      }
    }

    function drawLeaves(dt: number) {
      let any = false
      for (const leaf of falling) {
        if (!leaf.on) continue
        any = true
        leaf.age += dt
        if (leaf.y < leaf.ground) {
          leaf.vy += (128 - leaf.vy) * Math.min(1, dt * 1.9)
          leaf.vx *= Math.exp(-dt * 1.1)
          leaf.x += (leaf.vx + Math.sin(leaf.age * 3.4 + leaf.phase) * 46) * dt
          leaf.y += leaf.vy * dt
          leaf.turn += leaf.spin * dt * (0.5 + 0.5 * Math.cos(leaf.age * 3.4 + leaf.phase))
          if (leaf.y >= leaf.ground) leaf.age = 100
          leaf.node.setAttribute('opacity', String(Math.min(1, leaf.age * 8)))
        } else {
          // It lies on the grass for a moment and goes.
          const left = 1 - Math.max(0, leaf.age - 100.9) / 0.7
          leaf.node.setAttribute('opacity', Math.max(0, left).toFixed(2))
          if (left <= 0) leaf.on = false
        }
        // It tumbles: seen flat, then almost on its edge.
        const tilt = leaf.y < leaf.ground ? Math.cos(leaf.age * 3.4 + leaf.phase) ** 2 : 1
        leaf.node.setAttribute('transform', `translate(${leaf.x.toFixed(1)} ${leaf.y.toFixed(1)}) rotate(${leaf.turn.toFixed(1)}) scale(1 ${(0.45 + 0.55 * tilt).toFixed(2)})`)
      }
      return any
    }

    function draw() {
      const { bend, fear, time } = sim
      for (let i = 0; i < SEGMENTS; i++) segments[i]?.setAttribute('transform', `rotate(${(bend * BEND_SHARE[i] * DEG).toFixed(3)})`)
      sprigs.forEach(swayDraw)
      leaves.forEach(swayDraw)

      // Hand over hand: each reach is a quick pull and a rest.
      const pulls = 6
      const raw = climb * pulls
      const eased = climb >= 1 ? 1 : (Math.floor(raw) + (1 - Math.cos(Math.min(1, (raw % 1) * 1.35) * Math.PI)) / 2) / pulls
      const moving = climb < 1 || sim.climbing
      const reach = moving ? Math.sin((climb < 1 ? raw * Math.PI : time * 8.4)) : 0
      const along = PANDA_START + (PANDA_REST - PANDA_START) * eased - sim.slide
      const at = culmPoint(along, bend)
      panda?.setAttribute('transform', `translate(${at.x.toFixed(2)} ${at.y.toFixed(2)}) rotate(${(at.angle * DEG).toFixed(2)})`)
      swing?.setAttribute('transform', `rotate(${(sim.swing * DEG + reach * 2.4).toFixed(2)} ${GRIP.x} ${GRIP.y})`)

      const kick = Math.sin(time * 13) * fear
      legFar?.setAttribute('transform', `translate(0 ${(reach * 6).toFixed(2)}) rotate(${(fear * 34 + kick * 22).toFixed(2)} ${HIP.x} ${HIP.y})`)
      legNear?.setAttribute('transform', `translate(0 ${(-reach * 6).toFixed(2)}) rotate(${(fear * 26 - kick * 24).toFixed(2)} ${HIP.x} ${HIP.y})`)
      armTop?.setAttribute('transform', `translate(0 ${(-reach * 5).toFixed(2)})`)
      armLow?.setAttribute('transform', `translate(0 ${(reach * 7).toFixed(2)}) rotate(${(fear * 58 + Math.sin(time * 15) * fear * 24).toFixed(2)} ${SHOULDER.x} ${SHOULDER.y})`)
      head?.setAttribute('transform', `rotate(${(-sim.swing * DEG * 0.42 - reach * 3 + bend * 14).toFixed(2)} ${NECK.x} ${NECK.y})`)

      const scared = fear > 0.24
      gasp?.setAttribute('opacity', scared ? '1' : '0')
      smile?.setAttribute('opacity', scared ? '0' : '1')
      const blink = time > blinkAt && time < blinkAt + 0.13 ? 0.12 : 1 + fear * 0.32
      if (time > blinkAt + 0.13) blinkAt = time + 1.6 + Math.random() * 2.6
      eyes?.setAttribute('transform', `translate(50 50) scale(${(1 + fear * 0.12).toFixed(3)} ${blink.toFixed(3)}) translate(-50 -50)`)
      sweat?.setAttribute('opacity', (Math.max(0, fear - 0.45) * 1.8).toFixed(2))
      sweat?.setAttribute('transform', `translate(${(-(time * 26) % 9).toFixed(1)} ${(-(time * 18) % 6).toFixed(1)})`)
    }

    function talk() {
      if (sim.slips > slipsSeen) {
        slipsSeen = sim.slips
        drop(5)
        say('almost')
        return
      }
      const since = sim.time - saidAt
      if (sim.effort > 0.8) { if (since > 0.8) say('almost') }
      else if (sim.sinceHit < 0.6 && sim.effort > 0.5) { if (since > 0.7 || said === 'whoa') say('hold') }
      else if (sim.sinceHit < 0.6 && sim.effort > 0.26) say('whoa')
      else if (sim.sinceHit > 1.4 && (said === 'almost' || said === 'hold')) say('phew')
      else if (sim.sinceHit > 1.8 && (said === 'whoa' || said === 'hey')) say('again')
      else if (said === 'phew' && since > 2.4) say('again')
    }

    function tick(_time: number, delta: number) {
      const dt = Math.min(delta / 1000, 0.1)
      if (climb < 1) climb = Math.min(1, climb + dt / CLIMB_SECONDS)
      stepBamboo(sim, dt)
      const steps = Math.ceil(dt / 0.02)
      for (let step = 0; step < steps; step++) {
        for (const part of sprigs) swayStep(part, sim.bendV, dt / steps)
        for (const part of leaves) swayStep(part, sim.bendV, dt / steps)
      }
      const inTheAir = drawLeaves(dt)
      talk()
      draw()
      const talking = said !== 'hint' && said !== 'again'
      if (climb >= 1 && !inTheAir && !talking && bambooIsStill(sim) && leaves.every((leaf) => Math.abs(leaf.turn) < 0.004 && Math.abs(leaf.speed) < 0.03)) {
        settleBamboo(sim)
        for (const part of [...sprigs, ...leaves]) part.turn = part.speed = 0
        blinkAt = sim.time + 1
        draw()
        stop()
        restAWhile()
      }
    }
    function run() {
      if (running || !onScreen) return
      running = true
      gsap.ticker.add(tick)
    }
    function stop() {
      running = false
      fidget?.kill()
      gsap.ticker.remove(tick)
    }

    hit.current = (side) => {
      fidget?.kill()
      fidgets = 0
      hitBamboo(sim, side)
      if (sim.effort < 0.26 && climb >= 1) say('hey')
      drop(1 + Math.round(Math.random() + sim.effort * 1.6))
      onScreen = true
      run()
    }

    if (!element.dataset.play) {
      element.dataset.armed = 'true'
      climb = 0
      draw()
    }
    const observer = new IntersectionObserver((entries) => {
      const entry = entries[entries.length - 1]
      onScreen = entry.isIntersecting
      if (!onScreen) { stop(); return }
      if (!element.dataset.play && entry.intersectionRatio >= 0.25) element.dataset.play = 'true'
      if (element.dataset.play) run()
    }, { threshold: [0, 0.25] })
    observer.observe(element)

    return () => {
      observer.disconnect()
      stop()
      hit.current = null
    }
  }, [])

  // The bubble's words replay their pop each time they change.
  const [english, portuguese] = LINES[line]
  const bubble = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    const node = bubble.current
    if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    node.animate([{ transform: 'scale(.72)', opacity: 0 }, { transform: 'scale(1.05)', opacity: 1, offset: 0.55 }, { transform: 'scale(1)', opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.34, 1.3, .64, 1)' })
  }, [line])

  function strike(target: HTMLButtonElement, clientX: number) {
    const box = target.getBoundingClientRect()
    hit.current?.(clientX < box.left + box.width / 2 ? -1 : 1)
  }
  function down(event: PointerEvent<HTMLButtonElement>) {
    // A mouse hits on the way down. A finger may be starting a scroll, so it hits when it lifts without having moved.
    if (event.pointerType === 'mouse') { if (event.button === 0) strike(event.currentTarget, event.clientX); return }
    presses.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
  }
  function up(event: PointerEvent<HTMLButtonElement>) {
    const start = presses.current.get(event.pointerId)
    presses.current.delete(event.pointerId)
    if (!start) return
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) < 14) strike(event.currentTarget, event.clientX)
  }
  function click(event: MouseEvent<HTMLButtonElement>) {
    // Keyboard and assistive tech: a click with no pointer behind it.
    if (event.detail === 0) hit.current?.(Math.random() < 0.5 ? -1 : 1)
  }

  return (
    <div ref={root} className="kb-reveal">
      {children}
      <p ref={bubble} className="kb-says" aria-hidden="true"><strong lang="en">{english}</strong><span>{portuguese}</span></p>
      <button type="button" className="kb-hit" aria-label="Balançar o bambu" onPointerDown={down} onPointerUp={up} onPointerCancel={(event) => { presses.current.delete(event.pointerId) }} onClick={click} onContextMenu={(event) => event.preventDefault()} />
    </div>
  )
}
