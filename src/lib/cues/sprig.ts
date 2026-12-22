import { gsap } from '@/lib/gsap'
import { SEGMENT_H } from '@/features/explore/lib/bambooGeometry'
import { culmBand, culmHalf, leafShape, ringBand } from '@/features/explore/lib/bambooShapes'
import { NEAR, RIGHT, SIGNATURE, WRONG } from '@/lib/sound/score'

/**
 * O que acontece na borda da resposta.
 *
 * Certo: um broto de bambu nasce ali e cada folha abre numa nota. Quase: a segunda folha para no meio. Errado: a resposta
 * se dobra como bambu e volta, e uma folha desce e pousa no lugar onde o broto nasceria.
 *
 * O desenho é o do bambu da home (bambooShapes, cores em bamboo.css): reto, e cada folha tem o seu par do outro lado.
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

/** Where the leaf leaves the stem, its angle (0 right, -90 up), how far its tip falls, length and tone. */
type LeafSpot = { x?: number; y: number; degrees: number; droop: number; len: number; tone: 1 | 2 | 3 }

function leaf(parent: Element, { x = 0, y, degrees, droop, len, tone }: LeafSpot) {
  const moving = node('g', {}, node('g', { transform: `translate(${x} ${y})` }, parent))
  const shape = leafShape(len, degrees, droop, len * 0.165)
  node('path', { d: shape.full, class: `kb-lit-leaf${tone}` }, moving)
  node('path', { d: shape.shade, class: `kb-lit-fold${tone}` }, moving)
  gsap.set(moving, { svgOrigin: '0 0' })
  return moving
}

/** The two leaves of a node, the exact mirror of each other. */
const pair = (x: number, y: number, up: number, droop: number, len: number, tone: 1 | 2 | 3): [LeafSpot, LeafSpot] => [
  { x: -x, y, degrees: 180 + up, droop, len, tone }, { x, y, degrees: -up, droop, len, tone },
]

const [LEFT, RIGHT_LEAF] = pair(2.2, -55, 34, 44, 43, 1)
const TIP: LeafSpot = { y: -77, degrees: -90, droop: 0, len: 33, tone: 2 }
/** A second pair, that only a streak earns. */
const STREAK = pair(2.8, -29, 30, 40, 31, 3)

/** Joints from the ground up, the same ones of the bamboo on the home, `width` pixels wide, ending in a thin point. */
function culm(parent: Element, width: number, joint: number, joints: number, tip: number) {
  const stem = node('g', {}, parent)
  const unit = width / (2 * culmHalf(0, SEGMENT_H / 2))
  const top = culmHalf(joints - 1, SEGMENT_H) * unit * 0.86
  const y = -joint * joints
  node('path', { d: `M${-top} ${y}L-.7 ${y - tip}H.7L${top} ${y}Z`, class: 'kb-lit-culm' }, stem)
  node('path', { d: `M${-top} ${y}L-.7 ${y - tip}H-.3L${-top * 0.42} ${y}Z`, class: 'kb-lit-shade' }, stem)
  for (let index = 0; index < joints; index++) {
    const place = node('g', { transform: `translate(0 ${-joint * index}) scale(${unit} ${joint / SEGMENT_H})` }, stem)
    node('path', { d: culmBand(index, -1, 1), class: 'kb-lit-culm' }, place)
    node('path', { d: culmBand(index, -1, -0.42), class: 'kb-lit-shade' }, place)
  }
  for (let index = 1; index <= joints; index++) {
    const half = culmHalf(index - 1, SEGMENT_H) * unit + 0.5
    node('path', { d: ringBand(half - 0.5, 2.1, 1.6), class: 'kb-lit-bloom', transform: `translate(0 ${-joint * index})` }, stem)
    node('path', { d: ringBand(half, 0, 2.6), class: 'kb-lit-ring', transform: `translate(0 ${-joint * index})` }, stem)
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
  const stem = culm(plant, 7.6, 27, 2, 25)
  timeline
    .fromTo(stem, { scaleY: 0, scaleX: 0.6 }, { scaleY: 1.07, scaleX: 1, duration: 0.11, ease: 'power3.out' }, 0)
    .to(stem, { scaleY: 1, duration: 0.3, ease: 'sine.out' }, 0.11)
    // Follow-through: it whips past upright and settles.
    .fromTo(plant, { rotation: -13 }, { rotation: 0, duration: 1.15, ease: 'elastic.out(1, 0.38)' }, 0)
  return plant
}

export function growSprig(stage: Element, streak: number) {
  const timeline = gsap.timeline()
  const plant = rise(timeline, stage)
  if (streak >= 2) STREAK.forEach((spot, side) => unfurl(timeline, leaf(plant, spot), RIGHT.second, side ? -62 : 62))
  unfurl(timeline, leaf(plant, TIP), RIGHT.open + 0.09, -40)
  unfurl(timeline, leaf(plant, LEFT), RIGHT.open, 58)
  unfurl(timeline, leaf(plant, RIGHT_LEAF), RIGHT.open + 0.04, -58)
  return timeline
}

export function growAlmost(stage: Element) {
  const timeline = gsap.timeline()
  const plant = rise(timeline, stage)
  unfurl(timeline, leaf(plant, LEFT), NEAR.open, 58)
  // The second one starts to open, stops half way and waits there.
  const shy = leaf(plant, RIGHT_LEAF)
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
  const body = node('g', { transform: 'translate(-22 -2)' }, turn)
  const shape = leafShape(44, -4, 18, 8)
  node('path', { d: shape.full, class: 'kb-lit-leaf1' }, body)
  node('path', { d: shape.shade, class: 'kb-lit-fold1' }, body)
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
  const stem = culm(plant, 5.6, 20, 1, 13)
  timeline
    .fromTo(stem, { scaleY: 0 }, { scaleY: 1, duration: 0.16, ease: 'power3.out' }, 0)
    .fromTo(plant, { rotation: -9 }, { rotation: 0, duration: 0.8, ease: 'elastic.out(1, 0.42)' }, 0)
  const [left, right] = pair(1.8, -21, 40, 44, 28, 1)
  unfurl(timeline, leaf(plant, right), 0.1, -56)
  unfurl(timeline, leaf(plant, left), 0.17, 56)
  return timeline
}

/** Ki-VÓ-ra: three leaves, one per note, and the whole shoot takes the last one like a landing. */
export function growSignature(stage: Element) {
  const timeline = gsap.timeline()
  const plant = rise(timeline, stage)
  STREAK.forEach((spot, side) => unfurl(timeline, leaf(plant, spot), SIGNATURE.ra + 0.05, side ? -62 : 62))
  unfurl(timeline, leaf(plant, TIP), SIGNATURE.ra, -44)
  unfurl(timeline, leaf(plant, LEFT), SIGNATURE.ki + 0.05, 58)
  unfurl(timeline, leaf(plant, RIGHT_LEAF), SIGNATURE.vo, -58)
  timeline
    .to(plant, { scaleY: 0.92, duration: 0.09, ease: 'power2.in' }, SIGNATURE.ra - 0.09)
    .to(plant, { scaleY: 1, duration: 0.9, ease: 'elastic.out(1, 0.36)' }, SIGNATURE.ra)
  return timeline
}
