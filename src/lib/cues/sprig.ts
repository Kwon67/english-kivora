import { gsap } from '@/lib/gsap'
import { BAMBOO, leafPath, ribPath, sagFor } from '@/lib/bambooLeaf'
import { NEAR, RIGHT, SIGNATURE, WRONG } from '@/lib/sound/score'

/**
 * O que acontece na borda da resposta.
 *
 * Certo: um broto de bambu nasce ali e cada folha abre numa nota. Quase: a segunda folha para no meio. Errado: a resposta
 * se dobra como bambu e volta, e uma folha desce e pousa no lugar onde o broto nasceria.
 *
 * As montagens abaixo só desenham e devolvem a linha do tempo; quem toca, posiciona e recolhe é cues.ts. Os tempos vêm
 * da partitura, então cada folha chega com o som dela. Só transform e opacidade se movem.
 */
const NS = 'http://www.w3.org/2000/svg'

export function node<K extends keyof SVGElementTagNameMap>(name: K, attributes: Record<string, string | number>, parent?: Element) {
  const element = document.createElementNS(NS, name)
  for (const [key, value] of Object.entries(attributes)) element.setAttribute(key, String(value))
  parent?.append(element)
  return element
}

/** The picture's own unit is a pixel at `size` 1; 0,0 is where it touches the edge and y grows down. */
export function sheet(size: number) {
  const svg = node('svg', { width: 1, height: 1, viewBox: '0 0 1 1', class: 'k-cue', focusable: 'false', 'aria-hidden': 'true' })
  return { svg, stage: node('g', { transform: `scale(${size})` }, svg) }
}

type LeafSpot = { x: number; y: number; rot: number; len: number; tone: 0 | 1 | 2 }

function leaf(parent: Element, { x, y, rot, len, tone }: LeafSpot) {
  const place = node('g', { transform: `translate(${x} ${y}) rotate(${rot})` }, parent)
  const moving = node('g', {}, place)
  const sag = sagFor(rot)
  node('path', { d: leafPath(len, sag), fill: BAMBOO.leaves[tone] }, moving)
  node('path', { d: ribPath(len, sag), fill: 'none', stroke: BAMBOO.rib, 'stroke-width': 1.3, 'stroke-linecap': 'round', opacity: 0.75 }, moving)
  gsap.set(moving, { svgOrigin: '0 0' })
  return moving
}

/** Low leaf, high leaf, tip, and a fourth that only a streak earns. */
const LEAVES: LeafSpot[] = [
  { x: 1.5, y: -47, rot: 206, len: 45, tone: 0 },
  { x: 3.4, y: -60, rot: -24, len: 43, tone: 1 },
  { x: 5.4, y: -76, rot: -74, len: 37, tone: 2 },
  { x: 0.4, y: -25, rot: -30, len: 31, tone: 0 },
]

function cane(parent: Element) {
  const stem = node('g', {}, parent)
  node('path', { d: 'M-3.2 4C-2.8 -26 -1 -54 4 -78L6.4 -77.4C2.6 -53 2.4 -26 3 4Z', fill: BAMBOO.culm }, stem)
  node('path', { d: 'M-3.2 4C-2.8 -26 -1 -54 4 -78L4.9 -77.8C.6 -53 -.9 -26 -1.1 4Z', fill: BAMBOO.shade }, stem)
  for (const [x, y, w, rot] of [[0, -24, 8.4, 2], [2, -47, 7.4, 6]] as const) {
    node('rect', { x: x - w / 2, y: y - 1.5, width: w, height: 3, rx: 1.5, fill: BAMBOO.node, transform: `rotate(${rot} ${x} ${y})` }, stem)
  }
  gsap.set(stem, { svgOrigin: '0 0' })
  return stem
}

/** Snaps open so that it is wide on the note itself, then settles. An ease that merely starts there would look late. */
function unfurl(timeline: gsap.core.Timeline, target: Element, at: number, fold: number) {
  const snap = 0.13
  timeline
    .fromTo(target, { scale: 0, rotation: fold }, { scale: 1.1, rotation: fold * -0.14, duration: snap, ease: 'power2.out' }, Math.max(0.03, at + 0.02 - snap))
    .to(target, { scale: 1, rotation: 0, duration: 0.75, ease: 'elastic.out(1, 0.45)' }, Math.max(0.03, at + 0.02 - snap) + snap)
}

function rise(timeline: gsap.core.Timeline, stage: Element) {
  const plant = node('g', {}, stage)
  gsap.set(plant, { svgOrigin: '0 0' })
  const stem = cane(plant)
  timeline
    .fromTo(stem, { scaleY: 0.02, scaleX: 0.6 }, { scaleY: 1.07, scaleX: 1, duration: 0.11, ease: 'power3.out' }, 0)
    .to(stem, { scaleY: 1, duration: 0.3, ease: 'sine.out' }, 0.11)
    // Follow-through: it whips past upright and settles.
    .fromTo(plant, { rotation: -13 }, { rotation: 0, duration: 1.15, ease: 'elastic.out(1, 0.38)' }, 0)
  return plant
}

export function growSprig(stage: Element, streak: number) {
  const timeline = gsap.timeline()
  const plant = rise(timeline, stage)
  const [low, high, tip, extra] = LEAVES
  unfurl(timeline, leaf(plant, low), RIGHT.open, 58)
  unfurl(timeline, leaf(plant, high), RIGHT.open + 0.04, -58)
  unfurl(timeline, leaf(plant, tip), RIGHT.open + 0.09, -40)
  if (streak >= 2) unfurl(timeline, leaf(plant, extra), RIGHT.second, -62)
  return timeline
}

export function growAlmost(stage: Element) {
  const timeline = gsap.timeline()
  const plant = rise(timeline, stage)
  const [low, high] = LEAVES
  unfurl(timeline, leaf(plant, low), NEAR.open, 58)
  // The second one starts to open, stops half way and waits there.
  const shy = leaf(plant, high)
  timeline
    .fromTo(shy, { scale: 0, rotation: -70 }, { scale: 0.5, rotation: -34, duration: 0.24, ease: 'power3.out' }, NEAR.half - 0.08)
    .to(shy, { rotation: -27, duration: 0.16, ease: 'sine.inOut', yoyo: true, repeat: 3 }, NEAR.half + 0.24)
  return timeline
}

/** One leaf see-saws down and comes to rest on the edge. `drop` is how far above the edge it lets go. */
export function dropLeaf(stage: Element, drop = 74) {
  const timeline = gsap.timeline()
  const path = node('g', {}, stage)
  const sway = node('g', {}, path)
  const turn = node('g', {}, sway)
  const body = node('g', { transform: 'translate(-22 0)' }, turn)
  node('path', { d: leafPath(44, 0.1), fill: BAMBOO.leaves[1] }, body)
  node('path', { d: ribPath(44, 0.1), fill: 'none', stroke: BAMBOO.rib, 'stroke-width': 1.3, 'stroke-linecap': 'round', opacity: 0.75 }, body)
  gsap.set(turn, { svgOrigin: '0 0' })
  const fall = WRONG.land
  timeline
    .fromTo(path, { opacity: 0 }, { opacity: 1, duration: 0.07, ease: 'none' }, 0)
    .fromTo(path, { y: -drop }, { y: -4, duration: fall, ease: 'sine.in' }, 0)
    // Two swings, the second one shorter; the leaf tilts into each of them.
    .fromTo(sway, { x: 13 }, { x: -13, duration: fall * 0.5, ease: 'sine.inOut' }, 0)
    .to(sway, { x: 0, duration: fall * 0.5, ease: 'sine.inOut' }, fall * 0.5)
    .fromTo(turn, { rotation: -46 }, { rotation: 30, duration: fall * 0.46, ease: 'sine.inOut' }, 0)
    .to(turn, { rotation: -16, duration: fall * 0.34, ease: 'sine.inOut' }, fall * 0.46)
    .to(turn, { rotation: -5, duration: fall * 0.2, ease: 'power2.in' }, fall * 0.8)
    // It lands on one end first.
    .to(turn, { rotation: 3, duration: 0.09, ease: 'power2.out' }, fall)
    .to(turn, { rotation: -2, duration: 0.3, ease: 'sine.out' }, fall + 0.09)
  return timeline
}

/** The small shoot beside the right answer after a wrong one: this is where it would have grown. */
export function growBud(stage: Element) {
  const timeline = gsap.timeline()
  const plant = node('g', {}, stage)
  gsap.set(plant, { svgOrigin: '0 0' })
  const stem = node('g', {}, plant)
  node('path', { d: 'M-2.4 4C-2 -10 -.6 -22 2.4 -32L4.4 -31.4C2.4 -21 2.2 -10 2.4 4Z', fill: BAMBOO.culm }, stem)
  gsap.set(stem, { svgOrigin: '0 0' })
  timeline
    .fromTo(stem, { scaleY: 0.02 }, { scaleY: 1, duration: 0.16, ease: 'power3.out' }, 0)
    .fromTo(plant, { rotation: -9 }, { rotation: 0, duration: 0.8, ease: 'elastic.out(1, 0.42)' }, 0)
  unfurl(timeline, leaf(plant, { x: 2.6, y: -29, rot: -38, len: 33, tone: 1 }), 0.1, -56)
  unfurl(timeline, leaf(plant, { x: 0.4, y: -17, rot: 212, len: 27, tone: 0 }), 0.17, 56)
  return timeline
}

/** Ki-VÓ-ra: three leaves, one per note, and the whole shoot takes the last one like a landing. */
export function growSignature(stage: Element) {
  const timeline = gsap.timeline()
  const plant = rise(timeline, stage)
  const [low, high, tip, extra] = LEAVES
  unfurl(timeline, leaf(plant, low), SIGNATURE.ki + 0.05, 58)
  unfurl(timeline, leaf(plant, high), SIGNATURE.vo, -58)
  unfurl(timeline, leaf(plant, tip), SIGNATURE.ra, -44)
  unfurl(timeline, leaf(plant, extra), SIGNATURE.ra + 0.05, -62)
  timeline
    .to(plant, { scaleY: 0.92, duration: 0.09, ease: 'power2.in' }, SIGNATURE.ra - 0.09)
    .to(plant, { scaleY: 1, duration: 0.9, ease: 'elastic.out(1, 0.36)' }, SIGNATURE.ra)
  return timeline
}
