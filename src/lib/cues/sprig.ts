import { gsap } from '@/lib/gsap'
import { CULM_W, SEGMENT_H } from '@/features/explore/lib/bambooGeometry'
import { capBand, culmBand, culmHalf, leafShape, ringBand } from '@/features/explore/lib/bambooShapes'
import { SIGNATURE } from '@/lib/sound/score'

/**
 * O broto que nasce no fim de uma sessão, na palavra marcada do título. As respostas não têm desenho nenhum: só som e o
 * movimento da própria resposta (cues.ts).
 *
 * O desenho é o do bambu da home (bambooShapes, cores em bamboo.css): reto, da mesma espessura até a ponta, e cada folha
 * tem o seu par do outro lado.
 *
 * A montagem só desenha e devolve a linha do tempo; quem toca, posiciona e recolhe é cues.ts. Os tempos vêm da partitura,
 * então cada folha chega com o som dela. Só transform e opacidade se movem.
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

const [LEFT, RIGHT_LEAF] = pair(3.2, -55, 34, 44, 43, 1)
/** They come out from behind the round end: one straight up and a pair that falls to the sides. */
const TIP: LeafSpot[] = [{ y: -64, degrees: -90, droop: 0, len: 34, tone: 3 }, ...pair(0.5, -65, 48, 52, 27, 2)]
/** The second pair, lower on the stem. */
const LOWER = pair(3.2, -29, 30, 40, 31, 3)

/** Joints from the ground up, the same ones of the bamboo on the home, `width` pixels wide from the ground to the round end. */
function culm(parent: Element, width: number, joint: number, joints: number, tip: number) {
  const stem = node('g', {}, parent)
  const unit = width / CULM_W
  const cap = node('g', { transform: `translate(0 ${-joint * joints}) scale(${unit})` }, stem)
  node('path', { d: capBand(-1, 1, tip / unit), class: 'kb-lit-culm' }, cap)
  node('path', { d: capBand(-1, -0.42, tip / unit), class: 'kb-lit-shade' }, cap)
  for (let index = 0; index < joints; index++) {
    const place = node('g', { transform: `translate(0 ${-joint * index}) scale(${unit} ${joint / SEGMENT_H})` }, stem)
    node('path', { d: culmBand(-1, 1), class: 'kb-lit-culm' }, place)
    node('path', { d: culmBand(-1, -0.42), class: 'kb-lit-shade' }, place)
  }
  for (let index = 1; index <= joints; index++) {
    const half = culmHalf(0) * unit + 0.5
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
  const stem = culm(plant, 7.6, 27, 2, 17)
  timeline
    .fromTo(stem, { scaleY: 0 }, { scaleY: 1.07, duration: 0.11, ease: 'power3.out' }, 0)
    .to(stem, { scaleY: 1, duration: 0.3, ease: 'sine.out' }, 0.11)
    // Follow-through: it whips past upright and settles.
    .fromTo(plant, { rotation: -13 }, { rotation: 0, duration: 1.15, ease: 'elastic.out(1, 0.38)' }, 0)
  return plant
}

/** Ki-VÓ-ra: a leaf, its pair and the tip, one per note, and the whole shoot takes the last one like a landing. */
export function growSignature(stage: Element) {
  const timeline = gsap.timeline()
  const plant = rise(timeline, stage)
  LOWER.forEach((spot, side) => unfurl(timeline, leaf(plant, spot), SIGNATURE.ra + 0.05, side ? -62 : 62))
  const tip = node('g', {})
  plant.prepend(tip)
  TIP.forEach((spot, order) => unfurl(timeline, leaf(tip, spot), SIGNATURE.ra, [-44, 44, -44][order]))
  unfurl(timeline, leaf(plant, LEFT), SIGNATURE.ki + 0.05, 58)
  unfurl(timeline, leaf(plant, RIGHT_LEAF), SIGNATURE.vo, -58)
  timeline
    .to(plant, { scaleY: 0.92, duration: 0.09, ease: 'power2.in' }, SIGNATURE.ra - 0.09)
    .to(plant, { scaleY: 1, duration: 0.9, ease: 'elastic.out(1, 0.36)' }, SIGNATURE.ra)
  return timeline
}
