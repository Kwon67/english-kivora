import { iso } from './iso-kit'
import { EYE, EYE_R, LANCE, TIP } from './frame'
import { DIAL_MARKS, DIAL_MAX, DIAL_SPAN, dialAngle, dialShare } from './model'
import { DIAL, DIAL_R, DIAL_TOP, P, RIGHT, TICK_R, TRACK, UP } from './view'

/** The live face of the dial, drawn on canvas: ticks, answer slots, arrows and hands. */

// The bench projection is affine, and the dial's own twelve and three o'clock land on the screen's axes.
const centre = iso([DIAL[0], DIAL[1], DIAL_TOP], P)
const K = iso([DIAL[0] + RIGHT[0], DIAL[1] + RIGHT[1], DIAL_TOP], P)[0] - centre[0]
const FLAT = centre[1] - iso([DIAL[0] + UP[0], DIAL[1] + UP[1], DIAL_TOP], P)[1]

export const point = (angle: number, radius: number, side = 0): [number, number] => {
  const c = Math.cos(angle)
  const s = Math.sin(angle)
  return [centre[0] + K * (radius * s + side * c), centre[1] - FLAT * (radius * c - side * s)]
}
export const DIAL_BOX = { x: centre[0] - K * DIAL_R, y: centre[1] - FLAT * DIAL_R, w: 2 * K * DIAL_R, h: 2 * FLAT * DIAL_R }

/** Where a point of the drawing falls on the dial. */
export function dialAt(x: number, y: number) {
  const right = (x - centre[0]) / K
  const up = (centre[1] - y) / FLAT
  return { angle: Math.atan2(right, up), radius: Math.hypot(right, up) }
}

/** Follows a finger round the dial by the shortest way, so crossing the gap at six o'clock never flips a year to a minute. */
export function turnTo(share: number, angle: number) {
  let delta = angle - dialAngle(share)
  while (delta > Math.PI) delta -= Math.PI * 2
  while (delta < -Math.PI) delta += Math.PI * 2
  return Math.min(1, Math.max(0, share + delta / DIAL_SPAN))
}

export const nearest = (share: number, stops: number[]) =>
  stops.reduce((best, stop, index) => (Math.abs(stop - share) < Math.abs(stops[best]! - share) ? index : best), 0)

/** Each answer pulls the hand in when it comes close, like a detent under the finger. */
export function detent(share: number, stops: number[]) {
  const stop = stops[nearest(share, stops)]!
  const reach = Math.min(0.04, ...stops.filter(other => Math.abs(other - stop) > 1e-6).map(other => Math.abs(other - stop) / 2))
  const away = (share - stop) / reach
  return Math.abs(away) >= 1 ? share : stop + (share - stop) * away * away
}

const TICKS = (() => {
  const named: number[] = DIAL_MARKS.map(mark => mark.minutes)
  const ticks = named.map(minutes => ({ angle: dialAngle(dialShare(minutes)), length: 6.2 }))
  for (let power = 1; power <= DIAL_MAX; power *= 10) {
    for (let step = 1; step <= 9 && power * step <= DIAL_MAX; step++) {
      if (!named.includes(power * step)) ticks.push({ angle: dialAngle(dialShare(power * step)), length: step === 1 ? 3.6 : 2 })
    }
  }
  return ticks
})()

/** One arrow every eight and a half degrees or so. */
const STEP = 0.0293
const smooth = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x) }

export type Face = {
  hand: number
  trail: number
  now: number
  /** Lime band from now to the hand, while the word waits. */
  waiting: boolean
  /** Ring size: 0 at rest, 1 when held. */
  grip: number
  slots: { at: number; size: number; hot: number }[]
  wave: { from: number; to: number; head: number; alpha: number } | null
  /** 0-1 progress of the ring that opens when the word is due; 1 when there is none. */
  strike: number
}
export type Inks = { ink: string; olive: string; oliveDark: string; lime: string; limeSoft: string; paper: string }

type Ctx = CanvasRenderingContext2D
const trace = (ctx: Ctx, points: [number, number][]) => { points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath() }
/** Circles on the dial are ellipses on screen with level axes, so the canvas draws them exact. */
const disc = (ctx: Ctx, angle: number, radius: number, size: number) => { const [x, y] = point(angle, radius); ctx.moveTo(x + K * size, y); ctx.ellipse(x, y, K * size, FLAT * size, 0, 0, Math.PI * 2) }
/** A piece of ring between two angles. Canvas angles start at three o'clock, the dial's at twelve. */
const band = (ctx: Ctx, from: number, to: number, inner: number, outer: number) => {
  const a = Math.min(from, to) - Math.PI / 2
  const b = Math.max(from, to) - Math.PI / 2
  ctx.beginPath()
  ctx.ellipse(centre[0], centre[1], K * outer, FLAT * outer, 0, a, b)
  ctx.ellipse(centre[0], centre[1], K * inner, FLAT * inner, 0, b, a, true)
  ctx.closePath()
}

export function drawFace(ctx: Ctx, px: number, face: Face, inks: Inks) {
  const hand = dialAngle(face.hand)
  const now = dialAngle(face.now)

  // The scale swells under the hand, so the eye reads where it is even at speed.
  ctx.strokeStyle = inks.olive
  ctx.lineWidth = 1.1 * px
  for (const tick of TICKS) {
    const near = Math.exp(-(((tick.angle - hand) / 0.12) ** 2))
    if (near < 0.03) continue
    ctx.globalAlpha = near
    ctx.beginPath()
    ctx.moveTo(...point(tick.angle, TICK_R + 1.4 * near))
    ctx.lineTo(...point(tick.angle, TICK_R - tick.length - 1.6 * near))
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  if (Math.abs(face.hand - face.trail) > 0.002) {
    band(ctx, hand, dialAngle(face.trail), EYE_R - EYE * 0.62, EYE_R + EYE * 0.62)
    ctx.fillStyle = inks.limeSoft
    ctx.fill()
  }

  ctx.lineWidth = 0.6 * px
  ctx.strokeStyle = inks.olive
  if (face.waiting && hand - now > 0.004) {
    band(ctx, now, hand, TRACK[0] + 0.5, TRACK[1] - 0.5)
    ctx.fillStyle = inks.lime
    ctx.fill()
    ctx.stroke()
  }
  // One socket per answer, on the ring's own lane: whatever is chosen, the ring closes round it.
  face.slots.forEach((slot, index) => {
    if (slot.size < 0.02) return
    const gap = Math.min(...face.slots.map((other, i) => (i === index ? 1 : Math.abs(other.at - slot.at))))
    const size = Math.max(1.3, Math.min(2.5, gap * DIAL_SPAN * EYE_R * 0.44)) * slot.size * (1 + 0.3 * slot.hot)
    ctx.beginPath()
    disc(ctx, dialAngle(slot.at), EYE_R, size)
    ctx.fillStyle = slot.hot > 0.5 ? inks.olive : inks.lime
    ctx.fill()
    ctx.lineWidth = 0.9 * px
    ctx.stroke()
  })

  const wave = face.wave
  if (wave && wave.alpha > 0.01) {
    const way = Math.sign(wave.to - wave.from) || 1
    const count = Math.floor((Math.abs(wave.to - wave.from) - EYE / EYE_R / DIAL_SPAN) / STEP)
    ctx.strokeStyle = inks.olive
    ctx.lineWidth = 1.5 * px
    for (let i = 1; i <= count; i++) {
      const at = wave.from + way * i * STEP
      const born = smooth(((wave.head - at) * way) / 0.05)
      const left = smooth(((at - face.hand) * way - 0.02) / 0.022)
      const size = born * left
      if (size < 0.02) continue
      const angle = dialAngle(at)
      const open = 2.7 * (0.5 + 0.5 * size)
      ctx.globalAlpha = wave.alpha * size
      ctx.beginPath()
      ctx.moveTo(...point(angle, EYE_R + open, -1.35 * way))
      ctx.lineTo(...point(angle, EYE_R, 1.35 * way))
      ctx.lineTo(...point(angle, EYE_R - open, -1.35 * way))
      ctx.stroke()
    }
    ctx.globalAlpha = 1
  }

  // Time since the last answer: the thin hand.
  ctx.strokeStyle = inks.ink
  ctx.lineWidth = 0.9 * px
  ctx.beginPath()
  ctx.moveTo(...point(now, -7))
  ctx.lineTo(...point(now, 47.5))
  ctx.stroke()
  ctx.fillStyle = inks.ink
  ctx.beginPath()
  disc(ctx, now, 47.5, 1.25)
  ctx.fill()

  if (face.strike < 1) {
    const open = 1 - (1 - face.strike) ** 3
    ctx.globalAlpha = 1 - face.strike
    ctx.strokeStyle = inks.olive
    ctx.lineWidth = 1.4 * px
    ctx.beginPath()
    disc(ctx, hand, EYE_R, EYE + 9 * open)
    ctx.stroke()
    ctx.globalAlpha = 1
  }

  // The review hand.
  const eye = EYE + 1.9 * face.grip
  ctx.fillStyle = inks.olive
  ctx.beginPath()
  for (const outline of [LANCE, TIP]) trace(ctx, [...outline.map(([r, w]) => point(hand, r, w)), ...[...outline].reverse().map(([r, w]) => point(hand, r, -w))])
  ctx.fill()
  ctx.beginPath()
  disc(ctx, hand, -10.6, 2.5)
  ctx.fill()
  ctx.beginPath()
  disc(ctx, hand, EYE_R, eye - 0.7)
  ctx.globalAlpha = Math.min(1, Math.max(0, face.grip))
  ctx.fillStyle = inks.lime
  ctx.fill()
  ctx.globalAlpha = 1
  ctx.fillStyle = inks.olive
  ctx.beginPath()
  disc(ctx, hand, EYE_R, eye)
  disc(ctx, hand, EYE_R, eye - 1.4)
  ctx.fill('evenodd')
}
