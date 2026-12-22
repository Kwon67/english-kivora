'use client'

import { useLayoutEffect, useRef, type MouseEvent, type PointerEvent, type ReactNode } from 'react'
import { gsap } from '@/lib/gsap'
import { BEND_SHARE, culmPoint, GROUND_Y, SEGMENT_H, SEGMENTS } from '@/features/explore/lib/bambooGeometry'
import { bambooIsStill, createBambooSim, hitBamboo, settleBamboo, stepBamboo } from '@/features/explore/lib/bambooSim'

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
 * O bambu fica no fim da home, então ele só cresce quando aparece na tela. Depois, cada toque é um tapa: o bambu balança
 * e caem folhas. A física está em bambooSim.ts; aqui ela vira atributos do svg.
 *
 * Um único laço de quadros, que só existe enquanto algo se mexe e o bambu está na tela. Sem JavaScript, ou com
 * movimento reduzido, ele aparece pronto e parado.
 */
export default function BambooPlay({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const hit = useRef<((side: -1 | 1) => void) | null>(null)
  const presses = useRef(new Map<number, { x: number; y: number }>())

  useLayoutEffect(() => {
    const element = root.current
    if (!element) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (reduced.matches || !('IntersectionObserver' in window)) {
      element.dataset.play = 'true'
      return
    }

    const all = (name: string) => [...element.querySelectorAll<SVGGElement>(`[data-k='${name}']`)]
    const segments = all('segment')
    // Each twig and each leaf is a spring of its own, so they trail behind the culm and settle one after the other.
    const sprigs = all('sprig').map((node, i) => sway(node, 12.5 + (i % 3) * 1.5, 0.3, 0.13, 0.3))
    const leaves = all('leaf').map((node, i) => sway(node, 720 / (Number(node.dataset.l) + (i % 4) * 5), 0.17, 0.2, 0.5))
    const falling: Falling[] = all('fall').map((node) => ({ node, on: false, x: 0, y: 0, vx: 0, vy: 0, turn: 0, spin: 0, phase: 0, age: 0, ground: 0 }))

    const sim = createBambooSim()
    let running = false
    let onScreen = false
    let nextLeaf = 0
    let nextGust = 0
    let breezes = 0
    let breeze: gsap.core.Tween | undefined

    /** At rest, now and then, a light breeze. A handful of times, then it stays still. */
    function restAWhile() {
      breeze?.kill()
      if (breezes >= 6) return
      breeze = gsap.delayedCall(4.5 + Math.random() * 3, () => {
        breezes += 1
        sim.bendV += 0.1
        run()
      })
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
      for (let i = 0; i < SEGMENTS; i++) segments[i]?.setAttribute('transform', `rotate(${(sim.bend * BEND_SHARE[i] * DEG).toFixed(3)})`)
      sprigs.forEach(swayDraw)
      leaves.forEach(swayDraw)
    }

    function tick(_time: number, delta: number) {
      const dt = Math.min(delta / 1000, 0.1)
      stepBamboo(sim, dt)
      const steps = Math.ceil(dt / 0.02)
      for (let step = 0; step < steps; step++) {
        for (const part of sprigs) swayStep(part, sim.bendV, dt / steps)
        for (const part of leaves) swayStep(part, sim.bendV, dt / steps)
      }
      // Going all in shakes loose a handful at a time.
      nextGust -= dt
      if (sim.effort > 0.8 && nextGust <= 0) {
        nextGust = 1.15
        drop(5)
      }
      const inTheAir = drawLeaves(dt)
      draw()
      if (!inTheAir && bambooIsStill(sim) && leaves.every((leaf) => Math.abs(leaf.turn) < 0.004 && Math.abs(leaf.speed) < 0.03)) {
        settleBamboo(sim)
        for (const part of [...sprigs, ...leaves]) part.turn = part.speed = 0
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
      breeze?.kill()
      gsap.ticker.remove(tick)
    }

    hit.current = (side) => {
      breeze?.kill()
      breezes = 0
      hitBamboo(sim, side)
      drop(1 + Math.round(Math.random() + sim.effort * 1.6))
      onScreen = true
      run()
    }

    if (!element.dataset.play) element.dataset.armed = 'true'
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
      <button type="button" className="kb-hit" aria-label="Balançar o bambu" onPointerDown={down} onPointerUp={up} onPointerCancel={(event) => { presses.current.delete(event.pointerId) }} onClick={click} onContextMenu={(event) => event.preventDefault()} />
    </div>
  )
}
