import * as k from './iso-kit'
import type { Plane, Point3 } from './iso-kit'
import { DIAL_MARKS, DIAL_MAX, dialAngle, dialShare, EASE_MAX, EASE_MIN, easeAngle, PEGS, wordSize } from './model'
import {
  BASE, BED, BED_TOP, BEZEL_R, CAP_GAP, CAP_H, capPlan, CARD, CARD_H, CARD_Z, DIAL, DIAL_R, DIAL_TOP, EASE, EASE_R, EASE_TOP,
  FOOT_H, HOLDER, HOLDER_TOP, KEY_Y, KNOB, LAMP, P, PED_H, PED_R, PEG_H, PEG_PLATE, PEG_TOP, pegAt, PLATE_H, polar,
  POST_TOP, POSTS, SLOT, TICK_R, TRACK, TRAY,
} from './view'

/**
 * Static art of the review clock, built once on the server as SVG strings.
 * Layers come back in painter's order; the live component slots the moving groups between them.
 */

const at = (point: Point3) => k.iso(point, P)
const S = (paths: k.SolidPaths, style?: k.SolidStyle) => k.solidSvg(paths, style)
const L = (d: string, style?: k.LineStyle) => k.lineSvg(d, style)
const D = (points: Array<k.Flat>, style?: { size?: number; tone?: k.Tone }) => k.dotsSvg(points, style)
const top = (points: Plane[], z: number, closed = false) => k.onTop(points, z, P, closed)
const byDepth = (points: Plane[]) => [...points].sort((a, b) => k.depthOf([a[0], a[1], 0], P) - k.depthOf([b[0], b[1], 0], P))
const arcPoints = (centre: Plane, radius: number, from: number, to: number, steps = 64) =>
  Array.from({ length: steps + 1 }, (_, step) => polar(centre, from + ((to - from) * step) / steps, radius))

function base() {
  const out = [`<path class="iso-halo" d="${k.haloOf(k.insetPlan(BASE, -4), -PLATE_H - FOOT_H, PLATE_H, P)}"/>`]
  for (const [x, y] of byDepth(k.corners(BASE, 24))) {
    out.push(S(k.cylinder(x, y, 8, -PLATE_H - FOOT_H, 1.6, P, 22), { tone: 'lo' }))
    out.push(S(k.cylinder(x, y, 6.2, -PLATE_H - FOOT_H + 1.6, FOOT_H - 1.6, P, 22), { tone: 'mid' }))
  }
  out.push(S(k.slabOf(BASE, -PLATE_H, PLATE_H, P, 8, 1.8), { tone: 'mid', inner: L(k.sideSeam(BASE, -PLATE_H + 3.2, P, 8), { tone: 'faint' }) }))
  out.push(L(k.planOutline(k.insetPlan(BASE, 5.5), 0, P, 8), { tone: 'lo' }))
  const screws = k.corners(BASE, 11)
  out.push(L(screws.map(([x, y]) => k.ring(x, y, 2.4, 0, P, 18)).join(''), { tone: 'lo' }))
  out.push(D(screws.map(([x, y]) => at([x, y, 0])), { size: 0.55, tone: 'mid' }))
  return out.join('')
}

/** Flat parts set into the base: a minute ruler, a maker's plate and the peg counter's plate. */
function inlays() {
  const out: string[] = []
  const strip = { x: -119.5, y: -84, w: 8, d: 96, r: 1 }
  out.push(S(k.slabOf(strip, 0, 0.6, P, 3), { tone: 'lo', crease: 'none' }))
  const ticks = k.topTicks(strip.y + 4, strip.y + strip.d - 4, 4, 5, strip.x + 0.2, 0.6, [2.2, 4], P, 'y')
  out.push(L(ticks.minor, { tone: 'lo' }), L(ticks.major, { tone: 'mid' }))
  out.push(D([at([strip.x + 6, strip.y + 2, 0.6]), at([strip.x + 6, strip.y + strip.d - 2, 0.6])], { size: 0.45 }))

  const label = { x: 6, y: 85, w: 46, d: 9.5, r: 1.4 }
  out.push(S(k.slabOf(label, 0, 0.8, P, 4), { tone: 'lo', crease: 'none' }))
  out.push(L(k.planOutline(k.insetPlan(label, 1.4), 0.8, P, 4), { tone: 'faint' }))
  out.push(L(k.lineOnTop([label.x + 6, 88.2], [label.x + 32, 88.2], 0.8, P), { tone: 'lo', free: true }))
  out.push(L(k.lineOnTop([label.x + 6, 90.6], [label.x + 24, 90.6], 0.8, P), { tone: 'faint', free: true }))
  out.push(L(k.lineOnTop([label.x + 6, 92.6], [label.x + 28, 92.6], 0.8, P), { tone: 'faint', free: true }))
  out.push(D([at([label.x + 3, label.y + label.d / 2, 0.8]), at([label.x + label.w - 3, label.y + label.d / 2, 0.8])], { size: 0.45 }))

  out.push(S(k.slabOf(PEG_PLATE, 0, PEG_TOP, P, 4, 0.4), { tone: 'lo' }))
  out.push(L(Array.from({ length: PEGS }, (_, index) => k.ring(...pegAt(index), 2.9, PEG_TOP, P, 18)).join(''), { tone: 'mid' }))
  out.push(D([at([PEG_PLATE.x + 3, PEG_PLATE.y + PEG_PLATE.d / 2, PEG_TOP]), at([PEG_PLATE.x + PEG_PLATE.w - 3, PEG_PLATE.y + PEG_PLATE.d / 2, PEG_TOP])], { size: 0.45 }))
  return out.join('')
}

/** One peg per hole, built at its raised height; the live clock sinks it by PEG_SINK. */
export const pegs = Array.from({ length: PEGS }, (_, index) => {
  const [x, y] = pegAt(index)
  return S(k.cylinder(x, y, 2.1, PEG_TOP - 1, PEG_H + 1, P, 14, 0.3), { tone: 'hi', crease: 'lo' })
})
/** Pegs show only above the plate: each hole extruded upward. */
export const pegClip = Array.from({ length: PEGS }, (_, index) => k.cylinder(...pegAt(index), 2.4, PEG_TOP, 40, P, 24).fill).join('')

function holder() {
  const out: string[] = []
  out.push(S(k.slabOf(HOLDER, 0, HOLDER_TOP, P, 4, 0.8), { tone: 'mid', inner: L(k.sideSeam(HOLDER, 3.2, P, 4), { tone: 'faint' }) }))
  out.push(S(k.slabOf(SLOT, HOLDER_TOP - 0.01, 0.01, P, 2), { tone: 'hi', flat: true, crease: 'none' }))
  out.push(`<path class="clock-void" d="${k.planOutline(SLOT, HOLDER_TOP, P, 2)}"/>`)
  out.push(L(k.planOutline(SLOT, HOLDER_TOP, P, 2), { tone: 'mid' }))
  out.push(D([at([HOLDER.x + 4, HOLDER.y + 4, HOLDER_TOP]), at([HOLDER.x + 4, HOLDER.y + HOLDER.d - 4, HOLDER_TOP]), at([HOLDER.x + HOLDER.w - 4, HOLDER.y + 4, HOLDER_TOP])], { size: 0.45 }))
  return out.join('')
}

/** Guide posts and the bridge over the card: drawn after the card, which rides between them. */
function posts() {
  const out: string[] = []
  for (const [x, y] of POSTS) {
    out.push(S(k.cylinder(x, y, 3.1, HOLDER_TOP, 1.6, P, 16), { tone: 'mid' }))
    out.push(S(k.cylinder(x, y, 1.9, HOLDER_TOP + 1.6, POST_TOP - HOLDER_TOP - 1.6, P, 14), { tone: 'mid', crease: 'none', inner: L(k.sideArc(x, y, 1.9, 30, P, 12), { tone: 'faint' }) }))
  }
  const bridge = { x: -95.6, y: POSTS[0]![1] - 3.4, w: 5.2, d: POSTS[1]![1] - POSTS[0]![1] + 6.8, r: 2.2 }
  out.push(S(k.slabOf(bridge, POST_TOP, 3.2, P, 4, 0.5), { tone: 'mid', inner: L(k.sideSeam(bridge, POST_TOP + 1.6, P, 4), { tone: 'faint' }) }))
  out.push(D(POSTS.map(([x, y]) => at([x, y, POST_TOP + 3.2])), { size: 0.55, tone: 'hi' }))
  return out.join('')
}

/** The flashcard at full height. The live clock lowers it into the slot and lifts it when it is due. */
export function card(word: string) {
  const out: string[] = []
  out.push(S(k.slabOf(CARD, CARD_Z, CARD_H, P, 2, 0.3), { tone: 'hi', crease: 'lo', className: 'clock-card' }))
  const face = CARD.x + CARD.w
  out.push(`<text class="clock-word" transform="${k.sideMatrix([face, CARD.y + CARD.d / 2], CARD_Z + CARD_H - 15, P, 'right')}" font-size="${wordSize(word).toFixed(2)}" text-anchor="middle" data-word="">${word}</text>`)
  out.push(L(k.segment([face, CARD.y + 6, CARD_Z + CARD_H - 22], [face, CARD.y + CARD.d - 6, CARD_Z + CARD_H - 22], P), { tone: 'faint' }))
  return out.join('')
}
/** The slot extruded upward: the card shows only above the block. */
export const cardClip = k.slabOf(k.insetPlan(SLOT, -0.4), HOLDER_TOP, 80, P, 2).fill

function knob() {
  const [x, y] = KNOB
  const out: string[] = []
  out.push(S(k.cylinder(x, y, 7.2, 0, 2.2, P, 24), { tone: 'mid' }))
  out.push(S(k.cylinder(x, y, 5.6, 2.2, 6.4, P, 24, 0.5), { tone: 'mid', crease: 'lo' }))
  out.push(L(k.knurl(x, y, 5.6, 2.2, 8.6, 34, P), { tone: 'lo' }))
  out.push(L(k.lineOnTop([x, y], polar([x, y], 0.6, 4.4), 8.6, P), { tone: 'hi' }))
  out.push(D([at([x, y, 8.6])], { size: 0.6, tone: 'hi' }))
  return out.join('')
}

function dial() {
  const out: string[] = []
  const [x, y] = DIAL
  out.push(S(k.cylinder(x, y, PED_R, 0, PED_H, P, 72, 0.6), { tone: 'mid' }))
  out.push(D([0.42, 1.2, 1.98].map((angle) => at([...polar(DIAL, Math.PI + angle, PED_R - 1.9), PED_H] as Point3)), { size: 0.5, tone: 'mid' }))
  out.push(S(k.cylinder(x, y, DIAL_R, PED_H, DIAL_TOP - PED_H, P, 80, 0.9), {
    tone: 'hi', crease: 'lo',
    inner: L(k.knurl(x, y, DIAL_R, DIAL_TOP - 3.8, DIAL_TOP, 132, P, 0.35), { tone: 'lo' }) + L(k.sideArc(x, y, DIAL_R, DIAL_TOP - 3.8, P, 64), { tone: 'faint' }),
  }))
  out.push(L(k.ring(x, y, BEZEL_R, DIAL_TOP, P, 96), { tone: 'lo' }))
  out.push(L(k.ring(x, y, TICK_R, DIAL_TOP, P, 96), { tone: 'faint' }))

  // Log scale: a minor tick at every 2-9 of each decade, a longer one at each power of ten.
  const minor: string[] = []
  const decade: string[] = []
  const tick = (minutes: number, length: number) => {
    const angle = dialAngle(dialShare(minutes))
    return top([polar(DIAL, angle, TICK_R), polar(DIAL, angle, TICK_R - length)], DIAL_TOP)
  }
  const named: number[] = DIAL_MARKS.map(mark => mark.minutes)
  for (let power = 1; power <= DIAL_MAX; power *= 10) {
    for (let step = 1; step <= 9; step++) {
      const minutes = power * step
      if (minutes > DIAL_MAX) break
      if (named.includes(minutes)) continue
      if (step === 1) decade.push(tick(minutes, 3.6))
      else minor.push(tick(minutes, 2))
    }
  }
  out.push(L(minor.join(''), { tone: 'lo' }), L(decade.join(''), { tone: 'mid' }))
  // Named waits: a long tick and an index dot, the ones a learner reads on the buttons.
  const majors = DIAL_MARKS.map(mark => tick(mark.minutes, 6.2))
  out.push(L(majors.slice(1, -1).join(''), { tone: 'mid' }), L(majors[0]! + majors[majors.length - 1]!, { tone: 'hi' }))
  out.push(D(DIAL_MARKS.map(mark => at([...polar(DIAL, dialAngle(dialShare(mark.minutes)), TICK_R - 9.2), DIAL_TOP] as Point3)), { size: 0.75, tone: 'hi' }))

  // The track the countdown runs on: a closed band from the zero mark to the year stop.
  const from = dialAngle(0)
  const to = dialAngle(1)
  const band = [...arcPoints(DIAL, TRACK[1], from, to, 80), ...arcPoints(DIAL, TRACK[0], to, from, 80)]
  out.push(L(top(band, DIAL_TOP, true), { tone: 'faint' }))
  // Stop pins at both ends of the sweep.
  for (const angle of [from - 0.07, to + 0.07]) {
    const [px, py] = polar(DIAL, angle, 53.4)
    out.push(S(k.cylinder(px, py, 1.3, DIAL_TOP, 1.8, P, 16), { tone: 'mid', crease: 'none' }))
  }
  out.push(S(k.cylinder(x, y, 5.2, DIAL_TOP, 0.9, P, 32), { tone: 'mid', crease: 'none' }))
  return out.join('')
}

/** Hub cap over both hands. */
function hub() {
  const [x, y] = DIAL
  return S(k.cylinder(x, y, 3, DIAL_TOP + 0.6, 1.8, P, 28, 0.4), { tone: 'hi', crease: 'lo' }) + D([at([x, y, DIAL_TOP + 2.4])], { size: 0.6, tone: 'hi' })
}

function bed() {
  const out: string[] = []
  out.push(S(k.slabOf(BED, 0, BED_TOP, P, 5, 0.8), { tone: 'mid', inner: L(k.sideSeam(BED, 1.8, P, 5), { tone: 'faint' }) }))
  KEY_Y.forEach((_, index) => out.push(L(k.planOutline(k.insetPlan(capPlan(index), -1.3), BED_TOP, P, 4), { tone: 'lo' })))
  out.push(D([[BED.x + 3, BED.y + 3], [BED.x + BED.w - 3, BED.y + 3], [BED.x + 3, BED.y + BED.d - 3], [BED.x + BED.w - 3, BED.y + BED.d - 3]].map(([px, py]) => at([px!, py!, BED_TOP])), { size: 0.45 }))
  return out.join('')
}

/** A key: stem plus cap with 1-4 pips, built at rest; the live clock presses it down. */
export const keys = KEY_Y.map((yc, index) => {
  const plan = capPlan(index)
  const cx = plan.x + plan.w / 2
  const capTop = BED_TOP + CAP_GAP + CAP_H
  const out: string[] = []
  out.push(S(k.cylinder(cx, yc, 3, BED_TOP, CAP_GAP + 1, P, 14), { tone: 'mid', crease: 'none' }))
  out.push(S(k.slabOf(plan, BED_TOP + CAP_GAP, CAP_H, P, 4, 1), { tone: 'hi', crease: 'lo', className: 'clock-cap' }))
  out.push(L(k.planOutline(k.insetPlan(plan, 2.2), capTop, P, 4), { tone: 'faint' }))
  const pips = index + 1
  out.push(D(Array.from({ length: pips }, (_, pip) => at([cx, yc + (pip - (pips - 1) / 2) * 4.2, capTop])), { size: 0.95, tone: 'hi' }))
  return out.join('')
})
/** Tap target for each key: the cap and the bed under it, generous for a thumb. */
export const keyHits = KEY_Y.map((_, index) => k.slabOf(k.insetPlan(capPlan(index), -2.6), 0, BED_TOP + CAP_GAP + CAP_H, P, 3).fill)

function wires() {
  const out: string[] = []
  const startA: Point3 = [54.9, 24.5, 1.2]
  out.push(k.wireSvg(at(startA), at([BED.x + 14, BED.y + BED.d, 2.6]), { tone: 'mid', via: [at([70, 33, 0.3]), at([BED.x + 14, 41, 0.3])], size: 1.1 }))
  const pedB: Plane = [DIAL[0] - PED_R * 0.5, DIAL[1] + PED_R * 0.866]
  out.push(k.wireSvg(at([pedB[0], pedB[1], 1.2]), at([HOLDER.x + HOLDER.w, 66, 3]), { tone: 'mid', via: [at([pedB[0] - 4, pedB[1] + 1.4, 0.3]), at([-74, 66, 0.3])], size: 1.1 }))
  return out.join('')
}

function ease() {
  const [x, y] = EASE
  const out: string[] = []
  out.push(S(k.cylinder(x, y, EASE_R + 2.4, 0, 1.8, P, 36), { tone: 'mid' }))
  out.push(S(k.cylinder(x, y, EASE_R, 1.8, EASE_TOP - 1.8, P, 44, 0.6), {
    tone: 'hi', crease: 'lo',
    inner: L(k.knurl(x, y, EASE_R, EASE_TOP - 2.2, EASE_TOP, 70, P, 0.3), { tone: 'lo' }),
  }))
  out.push(L(k.ring(x, y, EASE_R - 1.6, EASE_TOP, P, 48), { tone: 'lo' }))
  const minor: string[] = []
  const major: string[] = []
  for (let tenth = Math.round(EASE_MIN * 10); tenth <= Math.round(EASE_MAX * 10); tenth++) {
    const angle = easeAngle(tenth / 10)
    const big = tenth % 5 === 0
    ;(big ? major : minor).push(top([polar(EASE, angle, EASE_R - 2.6), polar(EASE, angle, EASE_R - (big ? 5.8 : 4.2))], EASE_TOP))
  }
  out.push(L(minor.join(''), { tone: 'lo' }), L(major.join(''), { tone: 'mid' }))
  out.push(L(top(arcPoints(EASE, EASE_R - 2.6, easeAngle(EASE_MIN), easeAngle(EASE_MAX), 48), EASE_TOP), { tone: 'faint' }))
  // The neutral ease, 2.5, where every new card starts.
  out.push(D([at([...polar(EASE, easeAngle(2.5), EASE_R - 7.6), EASE_TOP] as Point3)], { size: 0.7, tone: 'hi' }))
  return out.join('')
}

function easeHub() {
  const [x, y] = EASE
  return S(k.cylinder(x, y, 1.8, EASE_TOP + 0.4, 1.2, P, 20), { tone: 'hi', crease: 'none' })
}

/** Today's queue: a few cards waiting in a shallow tray. */
function tray() {
  const out: string[] = []
  out.push(S(k.slabOf(TRAY, 0, 2.2, P, 4, 0.5), { tone: 'mid' }))
  out.push(L(k.planOutline(k.insetPlan(TRAY, 1.6), 2.2, P, 4), { tone: 'lo' }))
  const shifts: Plane[] = [[0.6, 0.4], [-0.5, 0.9], [0.9, -0.3], [-0.2, -0.6]]
  shifts.forEach(([dx, dy], index) => {
    const plan = { x: TRAY.x + 3 + dx, y: TRAY.y + 3 + dy, w: TRAY.w - 6, d: TRAY.d - 6, r: 1.2 }
    out.push(S(k.slabOf(plan, 2.2 + index * 1.1, 1.1, P, 2), { tone: 'hi', crease: 'none', className: index === shifts.length - 1 ? 'clock-card' : undefined }))
  })
  const topZ = 2.2 + shifts.length * 1.1
  const last = shifts[shifts.length - 1]!
  out.push(L(k.lineOnTop([TRAY.x + 7 + last[0], TRAY.y + 9 + last[1]], [TRAY.x + 19 + last[0], TRAY.y + 9 + last[1]], topZ, P), { tone: 'mid', free: true }))
  out.push(L(k.lineOnTop([TRAY.x + 7 + last[0], TRAY.y + 12 + last[1]], [TRAY.x + 15 + last[0], TRAY.y + 12 + last[1]], topZ, P), { tone: 'lo', free: true }))
  return out.join('')
}

function lamp() {
  const [x, y] = LAMP
  return [
    S(k.cylinder(x, y, 6.4, 0, 2, P, 24, 0.4), { tone: 'mid' }),
    S(k.cylinder(x, y, 4.6, 2, 5, P, 20), { tone: 'mid', crease: 'none', inner: L(k.sideArc(x, y, 4.6, 4.6, P, 18), { tone: 'faint' }) }),
    S(k.cylinder(x, y, 5.2, 7, 1.2, P, 22), { tone: 'mid' }),
    `<g class="clock-lens">${S(k.cylinder(x, y, 3.8, 8.2, 2.6, P, 20, 0.6), { tone: 'hi', crease: 'lo' })}</g>`,
  ].join('')
}

export const ART = {
  base: base() + inlays(),
  holder: holder(),
  posts: posts(),
  knob: knob(),
  dial: dial(),
  hub: hub(),
  bed: bed(),
  wires: wires(),
  ease: ease(),
  easeHub: easeHub(),
  lamp: lamp(),
  tray: tray(),
}
