import { CULM_W, SEGMENT_H } from './bambooGeometry'

/**
 * Every outline of the bamboo, worked out from numbers instead of drawn by eye: the culm is mirrored around its axis
 * and keeps one width from the ground to the tip, each node is the same shape, and each leaf follows a midrib that gravity
 * bends.
 */

const n = (value: number) => String(Math.round(value * 100) / 100)
const pt = (x: number, y: number) => `${n(x)} ${n(y)}`

/* Culm ------------------------------------------------------------------------------------------------------------ */

/** How much the culm swells right where it meets a node, as a share of its width, and how fast that fades. */
const FLARE = 0.13
const FLARE_FADE = 7

/** Half the width of a joint `joint` units tall, `y` units above its foot. Every joint is the same, wherever it stands. */
export function culmHalf(y: number, joint = SEGMENT_H) {
  const near = Math.exp(-y / FLARE_FADE) + Math.exp(-(joint - y) / FLARE_FADE)
  return (CULM_W / 2) * (1 + FLARE * near)
}

/** Heights where the outline is sampled: close together at the ends, where it curves, and far apart in between. */
const culmStops = (joint: number) => [0, 3, 7, 13, 22, joint / 2, joint - 22, joint - 13, joint - 7, joint - 3, joint]

/** How far the front of a ring hangs below its ends. It is what makes a flat shape read as a round stem. */
const SAG = 2.6

/** The part of a joint between two sides (-1 left edge, 1 right edge), from its foot up to `top`. */
export function culmBand(from: number, to: number, joint = SEGMENT_H, top = joint) {
  const stops = [...culmStops(joint).filter((y) => y < top), top]
  const edge = (side: number) => stops.map((y) => pt(side * culmHalf(y, joint), -y))
  if (top === joint) return `M${edge(from).join('L')}L${edge(to).reverse().join('L')}Z`
  // Half grown: the green ends in the same curve as the rings, like water in a round glass.
  const half = culmHalf(top, joint), at = (side: number) => -top + SAG * (1 - side * side)
  const left = [...edge(from).slice(0, -1), pt(from * half, at(from))], right = [...edge(to).slice(0, -1), pt(to * half, at(to))]
  return `M${left.join('L')}Q${pt(((from + to) / 2) * half, -top + SAG * (1 - from * to))} ${right.reverse().join('L')}Z`
}

/** The last piece, above the top node: as wide as the rest and closed by a round end. Cut between two sides like the others. */
export function capBand(from: number, to: number, height: number) {
  const half = CULM_W / 2, round = half * 0.86
  const shoulder = (side: number) => height - round + round * Math.sqrt(1 - side * side)
  const foot = (side: number) => [0, 3, 7, 13, 22].filter((y) => y < height - round).map((y) => pt(side * half * (1 + FLARE * Math.exp(-y / FLARE_FADE)), -y))
  return `M${foot(from).join('L')}L${pt(from * half, -shoulder(from))}A${n(half)} ${n(round)} 0 0 1 ${pt(to * half, -shoulder(to))}L${foot(to).reverse().join('L')}Z`
}

/** A ring around the culm: `half` wide, `h` tall, its middle at `y`. `from` and `to` cut it between two sides. */
export function ringBand(half: number, y: number, h: number, from = -1, to = 1) {
  const sag = SAG * Math.min(1, half / 15)
  const at = (side: number) => sag * (1 - side * side)
  const mid = ((from + to) / 2) * half
  // A quadratic through the ring's own parabola: the control point sits where the two end tangents meet.
  const control = sag * (1 - from * to)
  const cap = h / 2
  const round = `A${n(cap)} ${n(cap)} 0 0 1`
  return `M${pt(from * half, y - cap + at(from))}Q${pt(mid, y - cap + control)} ${pt(to * half, y - cap + at(to))}`
    + `${round} ${pt(to * half, y + cap + at(to))}Q${pt(mid, y + cap + control)} ${pt(from * half, y + cap + at(from))}${round} ${pt(from * half, y - cap + at(from))}Z`
}

/* Branches -------------------------------------------------------------------------------------------------------- */

type Point = [number, number]
const bez = (a: number, b: number, c: number, t: number) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c

/** A twig that starts thick at the node and ends thin: the outline of a quadratic curve with a falling width. */
export function twigPath(from: Point, bend: Point, to: Point, thick: number, thin: number) {
  const angle = (a: Point, b: Point) => Math.atan2(b[1] - a[1], b[0] - a[0])
  const off = (p: Point, a: number, w: number): Point => [p[0] - Math.sin(a) * w, p[1] + Math.cos(a) * w]
  const a0 = angle(from, bend), a1 = angle(from, to), a2 = angle(bend, to)
  const mid = (thick + thin) / 2
  const side = (s: number) => [off(from, a0, (s * thick) / 2), off(bend, a1, (s * mid) / 2), off(to, a2, (s * thin) / 2)] as const
  const [u0, u1, u2] = side(-1)
  const [d0, d1, d2] = side(1)
  return `M${pt(...u0)}Q${pt(...u1)} ${pt(...u2)}A${n(thin / 2)} ${n(thin / 2)} 0 0 1 ${pt(...d2)}Q${pt(...d1)} ${pt(...d0)}A${n(thick / 2)} ${n(thick / 2)} 0 0 1 ${pt(...u0)}Z`
}
export const twigPoint = (from: Point, bend: Point, to: Point, t: number): Point => [bez(from[0], bend[0], to[0], t), bez(from[1], bend[1], to[1], t)]

/* Leaves ---------------------------------------------------------------------------------------------------------- */

export type LeafShape = { full: string; shade: string }

/** How wide the blade is along its length: a short stalk, widest at a third, then a long, fine tip. */
const PEAK = 0.34
const blade = (s: number) => {
  const a = 0.92, b = (a * (1 - PEAK)) / PEAK
  return (Math.pow(s, a) * Math.pow(1 - s, b)) / (Math.pow(PEAK, a) * Math.pow(1 - PEAK, b))
}

/**
 * A bamboo leaf that leaves the twig at `degrees` (0 points right, -90 up) and is pulled towards the ground by `droop`
 * degrees by the time it reaches its tip. `shade` is its half away from the light, folded along the midrib.
 */
export function leafShape(length: number, degrees: number, droop: number, width = length * 0.125): LeafShape {
  const start = (degrees * Math.PI) / 180
  const turn = ((Math.cos(start) >= 0 ? droop : -droop) * Math.PI) / 180
  const heading = (s: number) => start + turn * Math.pow(s, 1.5)

  // The midrib, walked in small steps.
  const STEPS = 60
  const rib: Point[] = [[0, 0]]
  for (let i = 0; i < STEPS; i++) {
    const a = heading((i + 0.5) / STEPS)
    rib.push([rib[i][0] + (Math.cos(a) * length) / STEPS, rib[i][1] + (Math.sin(a) * length) / STEPS])
  }
  const ribAt = (s: number): Point => {
    const f = Math.min(STEPS, Math.max(0, s * STEPS)), i = Math.min(STEPS - 1, Math.floor(f)), k = f - i
    return [rib[i][0] + (rib[i + 1][0] - rib[i][0]) * k, rib[i][1] + (rib[i + 1][1] - rib[i][1]) * k]
  }
  const edge = (side: number) => (s: number): Point => {
    const [x, y] = ribAt(s), a = heading(s), w = (side * blade(s) * width) / 2
    return [x - Math.sin(a) * w, y + Math.cos(a) * w]
  }
  // A smooth curve through a few knots, with the true slope at each.
  const KNOTS = [0, 0.07, 0.34, 0.68, 1]
  const slope = (curve: (s: number) => Point, s: number): Point => {
    const lo = Math.max(0, s - 0.01), hi = Math.min(1, s + 0.01), a = curve(lo), b = curve(hi)
    return [(b[0] - a[0]) / (hi - lo), (b[1] - a[1]) / (hi - lo)]
  }
  const trace = (curve: (s: number) => Point, knots: number[]) => knots.slice(1).map((s, i) => {
    const from = knots[i], d = (s - from) / 3, a = curve(from), b = curve(s), da = slope(curve, from), db = slope(curve, s)
    return `C${pt(a[0] + da[0] * d, a[1] + da[1] * d)} ${pt(b[0] - db[0] * d, b[1] - db[1] * d)} ${pt(...b)}`
  }).join('')
  const back = [...KNOTS].reverse()
  // The light comes from the upper right, so the half that faces down is the dark one.
  const dark = Math.cos(start + turn * 0.4) >= 0 ? 1 : -1
  return {
    full: `M0 0${trace(edge(-1), KNOTS)}${trace(edge(1), back)}Z`,
    shade: `M0 0${trace(edge(dark), KNOTS)}${trace(ribAt, back)}Z`,
  }
}
