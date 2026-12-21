import { gsap } from '@/lib/gsap'
import type { KivoraCharacterId } from './characters'

/**
 * How each of Kivora's characters moves. Every drawing in characterArt.tsx tags its parts with `data-p` and their hinge
 * with `data-o`; here those parts act. Each animal has one act of its own (the panda munches, the penguin nods to the
 * music, the frog blinks one eye at a time) on top of a few shared gestures.
 *
 * Only transforms move, each act ends exactly where it began, and none lasts more than three seconds.
 */
type Timeline = gsap.core.Timeline
export type Gesture = 'signature' | 'greet' | 'blink' | 'glance' | 'tilt' | 'ears' | 'arrive'

export function readParts(svg: SVGSVGElement) {
  const cache = new Map<string, SVGGraphicsElement[]>()
  const get = (name: string) => {
    let found = cache.get(name)
    if (!found) {
      found = [...svg.querySelectorAll<SVGGraphicsElement>(name === 'eyes' ? "[data-c='eyes']" : `[data-p='${name}']`)]
      for (const part of found) {
        const hinge = part.dataset.o ?? (name === 'eyes' || name === 'eye' ? centreOf(part) : '50 50')
        gsap.set(part, { svgOrigin: hinge })
      }
      cache.set(name, found)
    }
    return found
  }
  return get
}
export type Parts = ReturnType<typeof readParts>

function centreOf(part: SVGGraphicsElement) {
  const box = part.getBBox()
  return `${box.x + box.width / 2} ${box.y + box.height / 2}`
}

/** Out and back: the shape of nearly every gesture. */
function sway(tl: Timeline, target: gsap.TweenTarget, vars: gsap.TweenVars, at: number, beat = 0.24, times = 1) {
  if (Array.isArray(target) && target.length === 0) return
  const rest = Object.fromEntries(Object.keys(vars).filter((key) => key !== 'stagger').map((key) => [key, key.startsWith('scale') ? 1 : 0]))
  const stagger = vars.stagger
  for (let i = 0; i < times; i++) {
    tl.to(target, { ...vars, duration: beat, ease: 'sine.inOut' }, at + i * beat * 2)
      .to(target, { ...rest, stagger, duration: beat, ease: i === times - 1 ? 'back.out(1.8)' : 'sine.inOut' }, at + i * beat * 2 + beat)
  }
}

function blink(tl: Timeline, get: Parts, at: number, times = 1) {
  for (let i = 0; i < times; i++) {
    tl.to(get('eyes'), { scaleY: 0.1, duration: 0.07, ease: 'power2.in' }, at + i * 0.24)
      .to(get('eyes'), { scaleY: 1, duration: 0.13, ease: 'power2.out' }, at + i * 0.24 + 0.08)
  }
}

/** Crouch, stretch, land. The body runs below the frame, so the cut never shows. */
function hop(tl: Timeline, get: Parts, at: number, height = 9) {
  tl.to(get('figure'), { scaleX: 1.05, scaleY: 0.92, duration: 0.13, ease: 'power2.out' }, at)
    .to(get('figure'), { scaleX: 0.97, scaleY: 1.05, y: -height, duration: 0.2, ease: 'power2.out' }, at + 0.13)
    .to(get('figure'), { scaleX: 1.04, scaleY: 0.95, y: 0, duration: 0.17, ease: 'power2.in' }, at + 0.33)
    .to(get('figure'), { scaleX: 1, scaleY: 1, duration: 0.5, ease: 'elastic.out(1, 0.5)' }, at + 0.5)
  // Loose things arrive a beat later than the body.
  tl.to([...get('ear'), ...get('tuft')], { rotation: -9, duration: 0.18, ease: 'power2.out' }, at + 0.16)
    .to([...get('ear'), ...get('tuft')], { rotation: 0, duration: 0.7, ease: 'elastic.out(1, 0.4)' }, at + 0.42)
}

const SIGNATURE: Record<KivoraCharacterId, (tl: Timeline, get: Parts) => void> = {
  // Brings the bamboo to its mouth and munches.
  panda(tl, get) {
    tl.to(get('prop'), { x: -15, y: -7, rotation: -20, duration: 0.42, ease: 'back.out(1.3)' }, 0)
      .to(get('head'), { rotation: 5, y: 1.5, duration: 0.42, ease: 'power2.out' }, 0.05)
    sway(tl, get('mouth'), { scaleY: 1.5, scaleX: 0.8 }, 0.45, 0.09, 6)
    sway(tl, get('ear'), { rotation: 7 }, 0.45, 0.18, 3)
    blink(tl, get, 0.95, 2)
    tl.to(get('prop'), { x: 0, y: 0, rotation: 0, duration: 0.5, ease: 'back.out(1.4)' }, 1.62)
      .to(get('head'), { rotation: 0, y: 0, duration: 0.5, ease: 'back.out(1.6)' }, 1.62)
  },
  // Keeps the orange balanced: the head leans, the orange leans back, and it bounces once.
  capivara(tl, get) {
    tl.to(get('head'), { rotation: -7, duration: 0.45, ease: 'sine.inOut' }, 0)
      .to(get('prop'), { rotation: 17, x: 2, duration: 0.45, ease: 'sine.inOut' }, 0.06)
      .to(get('head'), { rotation: 6, duration: 0.6, ease: 'sine.inOut' }, 0.5)
      .to(get('prop'), { rotation: -19, x: -2, duration: 0.6, ease: 'sine.inOut' }, 0.56)
      .to(get('head'), { rotation: 0, duration: 0.3, ease: 'sine.inOut' }, 1.15)
      .to(get('head'), { y: 2, duration: 0.12, ease: 'power2.out' }, 1.32)
      .to(get('head'), { y: 0, duration: 0.35, ease: 'back.out(3)' }, 1.44)
      .to(get('prop'), { y: -11, x: 0, rotation: 0, duration: 0.24, ease: 'power2.out' }, 1.44)
      .to(get('prop'), { y: 0, duration: 0.24, ease: 'power2.in' }, 1.68)
      .to(get('prop'), { scaleY: 0.84, scaleX: 1.1, duration: 0.08 }, 1.92)
      .to(get('prop'), { scaleY: 1, scaleX: 1, duration: 0.5, ease: 'elastic.out(1, 0.4)' }, 2)
    blink(tl, get, 2.05)
  },
  // Chatters: the beak opens on its hinge while the crest bobs.
  tucano(tl, get) {
    const chatter = (at: number, open: number) => {
      tl.to(get('jaw'), { rotation: open, duration: 0.1, ease: 'power2.out' }, at)
        .to(get('beak'), { rotation: -open * 0.4, duration: 0.1, ease: 'power2.out' }, at)
        .to([...get('jaw'), ...get('beak')], { rotation: 0, duration: 0.12, ease: 'power2.in' }, at + 0.11)
    }
    tl.to(get('head'), { rotation: -6, duration: 0.3, ease: 'back.out(1.6)' }, 0)
    ;[0.18, 0.42, 0.66].forEach((at, i) => chatter(at, 11 + i * 2))
    sway(tl, get('tuft'), { rotation: -12 }, 0.2, 0.12, 3)
    tl.to(get('head'), { rotation: 5, duration: 0.3, ease: 'back.out(1.6)' }, 1)
    ;[1.16, 1.4].forEach((at) => chatter(at, 15))
    tl.to(get('head'), { rotation: 0, duration: 0.45, ease: 'back.out(1.6)' }, 1.72)
    blink(tl, get, 1.75)
  },
  // Hears something: one ear, then the other, then a tilt of the head.
  raposa(tl, get) {
    const [left, right] = get('ear')
    if (left) sway(tl, left, { rotation: -15 }, 0, 0.1, 2)
    if (right) sway(tl, right, { rotation: -15 }, 0.42, 0.1, 2)
    tl.to(get('look'), { x: 2.2, duration: 0.18, ease: 'power2.out' }, 0.4)
      .to(get('head'), { rotation: 9, duration: 0.4, ease: 'back.out(1.7)' }, 0.75)
    sway(tl, get('prop'), { rotation: -2.5 }, 0.8, 0.2, 2)
    blink(tl, get, 1.25, 2)
    tl.to(get('look'), { x: 0, duration: 0.25 }, 1.6)
      .to(get('head'), { rotation: 0, duration: 0.5, ease: 'back.out(1.7)' }, 1.72)
  },
  // Gills ripple from top to bottom, like under water.
  axolote(tl, get) {
    const gills = get('gill')
    for (let i = 0; i < 3; i++) sway(tl, [gills[i], gills[i + 3]].filter(Boolean), { rotation: i === 2 ? -13 : 13 }, i * 0.11, 0.26, 3)
    sway(tl, get('head'), { y: -2.6 }, 0.1, 0.5, 2)
    sway(tl, get('tuft'), { rotation: 9 }, 0.2, 0.26, 3)
    sway(tl, get('mouth'), { scaleX: 1.14, scaleY: 1.25 }, 0.5, 0.3)
    blink(tl, get, 1.5, 2)
  },
  // The glasses slide down its nose; it peers over them and nudges them back up.
  gato(tl, get) {
    tl.to(get('prop'), { y: 7, duration: 0.7, ease: 'power1.in' }, 0)
      .to(get('head'), { rotation: 4, y: 1.5, duration: 0.6, ease: 'sine.inOut' }, 0.15)
    blink(tl, get, 0.85, 2)
    tl.to(get('head'), { rotation: -4, y: -1.5, duration: 0.16, ease: 'power2.out' }, 1.36)
      .to(get('prop'), { y: 0, duration: 0.2, ease: 'back.out(2.4)' }, 1.4)
      .to(get('head'), { rotation: 0, y: 0, duration: 0.5, ease: 'back.out(1.6)' }, 1.62)
    sway(tl, get('ear'), { rotation: 11 }, 1.45, 0.09, 2)
  },
  // Croaks: the chin swells, then one eye blinks after the other.
  sapo(tl, get) {
    sway(tl, get('chin'), { scaleY: 1.16, scaleX: 1.03 }, 0, 0.16, 2)
    sway(tl, get('head'), { scaleX: 1.03, scaleY: 0.97 }, 0, 0.16, 2)
    const eyes = get('eye')
    const pair = eyes.length / 2
    ;[0, 1].forEach((side) => {
      const own = Array.from({ length: pair }, (_, i) => eyes[i * 2 + side]).filter(Boolean)
      tl.to(own, { scaleY: 0.1, duration: 0.09, ease: 'power2.in' }, 0.8 + side * 0.26).to(own, { scaleY: 1, duration: 0.16, ease: 'power2.out' }, 0.91 + side * 0.26)
    })
    tl.to(get('prop'), { rotation: 360, duration: 0.8, ease: 'back.inOut(1.4)' }, 1.3).set(get('prop'), { rotation: 0 })
  },
  // Nods to the beat; the ear cups pulse with it.
  pinguim(tl, get) {
    for (let i = 0; i < 4; i++) {
      const at = i * 0.46
      tl.to(get('head'), { y: 3.4, rotation: i % 2 ? -5 : 5, duration: 0.16, ease: 'power2.out' }, at)
        .to(get('head'), { y: 0, rotation: i % 2 ? -2 : 2, duration: 0.3, ease: 'sine.inOut' }, at + 0.16)
        .to(get('cup'), { scale: 1.12, duration: 0.09, ease: 'power2.out' }, at)
        .to(get('cup'), { scale: 1, duration: 0.3, ease: 'power2.out' }, at + 0.09)
    }
    sway(tl, get('jaw'), { scaleY: 1.5 }, 0.92, 0.12, 2)
    sway(tl, get('body'), { scaleX: 1.025 }, 0, 0.23, 4)
    tl.to(get('head'), { rotation: 0, duration: 0.4, ease: 'back.out(1.8)' }, 1.86)
  },
  // Chews sideways with the ears out of step.
  lhama(tl, get) {
    for (let i = 0; i < 5; i++) tl.to(get('muzzle'), { x: i % 2 ? 2 : -2, y: 0.8, duration: 0.17, ease: 'sine.inOut' }, i * 0.19)
    tl.to(get('muzzle'), { x: 0, y: 0, duration: 0.2, ease: 'sine.out' }, 0.95)
    const [left, right] = get('ear')
    if (left) sway(tl, left, { rotation: -17 }, 0.15, 0.13, 2)
    if (right) sway(tl, right, { rotation: -17 }, 0.75, 0.13, 2)
    sway(tl, get('head'), { rotation: -5, y: -2 }, 1.1, 0.36)
    sway(tl, get('tuft'), { y: -1.8 }, 1.1, 0.18, 2)
    blink(tl, get, 1.2, 2)
  },
  // The arms wave one after the other and it says "oh".
  polvo(tl, get) {
    const arms = get('arm')
    arms.forEach((arm, i) => sway(tl, arm, { rotation: i % 2 ? 7 : 15 }, (i % 2) * 0.12 + (i > 1 ? 0.08 : 0), 0.28, 3))
    sway(tl, get('head'), { y: -3.4, scaleY: 1.03 }, 0.1, 0.42, 2)
    sway(tl, get('mouth'), { scale: 1.35 }, 0.3, 0.2, 2)
    blink(tl, get, 1.7, 2)
  },
  // Gets ready to pounce: low, a wiggle, up.
  onca(tl, get) {
    tl.to(get('head'), { y: 6, duration: 0.3, ease: 'power2.out' }, 0)
      .to(get('look'), { y: -1.4, duration: 0.3, ease: 'power2.out' }, 0)
      .to(get('ear'), { rotation: -14, duration: 0.25, ease: 'power2.out' }, 0.05)
    for (let i = 0; i < 4; i++) tl.to(get('head'), { x: i % 2 ? 2.6 : -2.6, duration: 0.1, ease: 'sine.inOut' }, 0.42 + i * 0.1)
    tl.to(get('head'), { x: 0, y: -7, duration: 0.2, ease: 'power3.out' }, 0.88)
      .to(get('look'), { y: 0, duration: 0.2 }, 0.9)
      .to(get('ear'), { rotation: 0, duration: 0.6, ease: 'elastic.out(1, 0.4)' }, 0.92)
      .to(get('head'), { y: 0, duration: 0.55, ease: 'back.out(2)' }, 1.1)
    blink(tl, get, 1.5, 2)
  },
  // Nods off over the book, catches itself and turns the page.
  preguica(tl, get) {
    tl.to(get('eyes'), { scaleY: 0.3, duration: 0.8, ease: 'sine.inOut' }, 0)
      .to(get('head'), { rotation: 6, y: 4, duration: 1, ease: 'sine.in' }, 0.1)
      .to(get('eyes'), { scaleY: 0.1, duration: 0.2 }, 0.85)
      .to(get('head'), { rotation: -3, y: -2, duration: 0.2, ease: 'power3.out' }, 1.25)
      .to(get('eyes'), { scaleY: 1.1, duration: 0.14, ease: 'power2.out' }, 1.25)
      .to(get('eyes'), { scaleY: 1, duration: 0.2 }, 1.6)
      .to(get('head'), { rotation: 0, y: 0, duration: 0.5, ease: 'back.out(1.6)' }, 1.5)
      .set(get('page'), { opacity: 1, scaleX: 1 }, 1.7)
      .to(get('page'), { scaleX: -1, duration: 0.55, ease: 'sine.inOut' }, 1.72)
      .set(get('page'), { opacity: 0, scaleX: 1 }, 2.3)
    sway(tl, get('tuft'), { rotation: 14 }, 1.25, 0.12, 2)
  },
}

/** Builds one gesture. The caller plays it, so only one runs at a time. */
export function composeGesture(gesture: Gesture, character: KivoraCharacterId, get: Parts): Timeline {
  const tl = gsap.timeline()
  const side = Math.random() < 0.5 ? -1 : 1
  if (gesture === 'signature') SIGNATURE[character](tl, get)
  else if (gesture === 'blink') blink(tl, get, 0, Math.random() < 0.35 ? 2 : 1)
  else if (gesture === 'greet') {
    hop(tl, get, 0)
    sway(tl, get('head'), { rotation: side * 8 }, 0.5, 0.2, 2)
    blink(tl, get, 0.62)
  } else if (gesture === 'glance') {
    tl.to(get('look'), { x: side * 2.3, y: -0.5, duration: 0.16, ease: 'power2.out' }, 0)
      .to(get('head'), { rotation: side * 3, duration: 0.35, ease: 'power2.out' }, 0.05)
      .to(get('look'), { x: -side * 1.8, duration: 0.18, ease: 'power2.inOut' }, 0.85)
      .to(get('head'), { rotation: -side * 2, duration: 0.4, ease: 'power2.inOut' }, 0.88)
      .to(get('look'), { x: 0, y: 0, duration: 0.2, ease: 'power2.out' }, 1.6)
      .to(get('head'), { rotation: 0, duration: 0.4, ease: 'power2.out' }, 1.6)
    blink(tl, get, 1.58)
  } else if (gesture === 'tilt') {
    tl.to(get('head'), { rotation: side * 8, duration: 0.4, ease: 'back.out(1.8)' }, 0)
      .to(get('head'), { rotation: 0, duration: 0.55, ease: 'back.out(1.6)' }, 1.1)
    blink(tl, get, 0.55, 2)
  } else if (gesture === 'ears') {
    const loose = [...get('ear'), ...get('tuft'), ...get('gill').slice(0, 1), ...get('arm').slice(0, 1)]
    if (loose.length) sway(tl, loose[Math.floor(Math.random() * loose.length)], { rotation: -13 }, 0, 0.1, 2)
    blink(tl, get, 0.24)
  } else {
    // Comes up from under the edge and looks around.
    tl.fromTo(get('figure'), { y: 78 }, { y: 0, duration: 0.85, ease: 'back.out(1.35)' }, 0)
      .fromTo(get('head'), { rotation: side * -7 }, { rotation: 0, duration: 0.9, ease: 'back.out(2)' }, 0.18)
    blink(tl, get, 0.8, 2)
  }
  return tl
}
