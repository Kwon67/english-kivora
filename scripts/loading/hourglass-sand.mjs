// Works out where the sand is at each instant of the hourglass's cycle and writes it as CSS keyframes, so what leaves
// the top bulb is always what lands in the other one. Run: node scripts/loading/hourglass-sand.mjs --write
import { readFileSync, writeFileSync } from 'node:fs'
export const CYCLE = 4.2
export const FLOW = [0.012, 0.75] // the top drains, at a constant rate
export const FALL = 0.03 // what the first grain takes to land
export const FLIP = [0.79, 0.972]
export const FILL = 0.66
// Upper bulb, right-hand wall (centre line of the glass), y from the cap to the neck. Same as the path in Hourglass.tsx.
const CAP = -20.4, WALL = 1.2
const seg = [[[13, -14.2], [13, -7.2], [2.5, -6.6], [2.5, 0]]]
const bez = ([a, b, c, d], t) => { const m = 1 - t; return [0, 1].map(i => m*m*m*a[i] + 3*m*m*t*b[i] + 3*m*t*t*c[i] + t*t*t*d[i]) }
const wall = [[13, CAP], ...Array.from({ length: 400 }, (_, i) => bez(seg[0], i / 399))]
const inner = wall.map((p, i) => { const a = wall[Math.max(0, i - 1)], b = wall[Math.min(wall.length - 1, i + 1)]; const dx = b[0]-a[0], dy = b[1]-a[1], l = Math.hypot(dx, dy) || 1; return [p[0] - dy / l * WALL, p[1] + dx / l * WALL] })
const half = y => { for (let i = 1; i < inner.length; i++) if (inner[i][1] >= y) { const a = inner[i-1], b = inner[i]; const k = (y - a[1]) / ((b[1] - a[1]) || 1); return a[0] + (b[0]-a[0]) * Math.min(1, Math.max(0, k)) } return inner.at(-1)[0] }
const STEP = 0.07
const upper = []
for (let y = CAP + STEP / 2; y < 0; y += STEP) { const w = half(y); for (let x = STEP / 2; x < w; x += STEP) upper.push([x, y], [-x, y]) }
export const PIVOT = 11
const lower = upper.map(([x, y]) => [x, -y])
const rad = Math.PI / 180
function level(cells, py, phi, slope, share) {
  const c = Math.cos(-phi * rad), s = Math.sin(-phi * rad), t = Math.tan(slope * rad)
  const v = new Float64Array(cells.length)
  cells.forEach(([x, y0], i) => { const y = y0 - py; const u = c*x - s*y, w = s*x + c*y; v[i] = w - Math.abs(u) * t })
  v.sort()
  const n = Math.round(cells.length * FILL * share)
  return n <= 0 ? v.at(-1) + 0.6 : v[v.length - n]
}
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const smooth = v => { v = clamp(v); return v*v*(3 - 2*v) }
export function turn(p) { // the glass's angle
  if (p <= FLIP[0]) return 0
  const k = clamp((p - FLIP[0]) / (FLIP[1] - FLIP[0]))
  const wind = -7 * Math.sin(Math.PI * clamp(k / 0.26)) * (k < 0.26 ? 1 : 0)
  const go = clamp((k - 0.16) / 0.84)
  const c1 = 0.9, e = go < .5 ? (Math.pow(2*go, 2) * ((c1*0+1)*2*go*1)) / 2 : 1 - Math.pow(2 - 2*go, 3) / 2
  return wind + 180 * e
}
// The sand's slope chases the vertical like a heavy liquid.
const N = 4000, lag = new Float64Array(N + 1); let a = 0, va = 0
for (let i = 1; i <= N; i++) { const p = i / N, dt = CYCLE / N; const w = 21, z = 0.62; va += (w*w*(-turn(p) - a) - 2*z*w*va) * dt; a += va * dt; lag[i] = a }
const end = lag[N]
const tilt = p => { const v = lag[Math.round(p * N)]; return v + (-180 - end) * smooth((p - 0.93) / 0.07) }
export function state(p) {
  const top = 1 - clamp((p - FLOW[0]) / (FLOW[1] - FLOW[0]))
  const bottom = clamp((p - FLOW[0] - FALL) / (FLOW[1] - FLOW[0]))
  const dip = -15 * smooth((p - FLOW[0]) / 0.14)
  const heap = p < FLIP[0] ? 23 - 5 * bottom : 18 * (1 - smooth(Math.abs(turn(p)) / 70))
  const phi = p <= FLIP[0] ? 0 : tilt(p)
  return {
    top: { phi: 0, slope: dip, d: level(upper, -PIVOT, 0, dip, top) },
    bottom: { phi, slope: heap, d: level(lower, PIVOT, phi, heap, bottom) },
    turn: turn(p),
  }
}
const r = (v, n = 2) => +v.toFixed(n)
export function css() {
  const flow = [0, .012, .05, .09, .14, .2, .27, .34, .42, .5, .57, .63, .67, .7, .72, .735, .75, .765]
  const flowB = [0, .042, .05, .065, .085, .11, .15, .2, .27, .35, .44, .53, .62, .7, .75, .78, .79]
  const flip = []; for (let p = FLIP[0]; p <= 1.00001; p += 0.0075) flip.push(Math.min(1, p))
  if (flip.at(-1) < 1) flip.push(1)
  const kf = (name, ps, f) => {
    const rows = [...new Set(ps.map(p => r(p * 100)))].map(at => [at, f(state(at / 100))])
    // A stop between two equal ones says nothing.
    const kept = rows.filter(([, v], i) => i === 0 || i === rows.length - 1 || v !== rows[i - 1][1] || v !== rows[i + 1][1])
    return `@keyframes ${name} { ${kept.map(([at, v]) => `${at}% { transform: ${v}; }`).join(' ')} }\n`
  }
  const both = [...new Set([...flowB, ...flip])]
  return [
    kf('k-sand-top', [...flow, 1], s => `translateY(${r(s.top.d)}px)`),
    kf('k-sand-top-l', [0, .012, .05, .09, .152, 1], s => `skewY(${r(-s.top.slope)}deg)`),
    kf('k-sand-top-r', [0, .012, .05, .09, .152, 1], s => `skewY(${r(s.top.slope)}deg)`),
    kf('k-sand-low', both, s => `rotate(${r(s.bottom.phi)}deg) translateY(${r(s.bottom.d)}px)`),
    kf('k-sand-low-l', [0, .042, .4, ...flip], s => `skewY(${r(-s.bottom.slope)}deg)`),
    kf('k-sand-low-r', [0, .042, .4, ...flip], s => `skewY(${r(s.bottom.slope)}deg)`),
    kf('k-glass-turn', [0, ...flip], s => `rotate(${r(s.turn)}deg)`),
  ].join('')
}

const file = new URL('../../src/components/loading/waiting.css', import.meta.url)
const MARK = '/* Written by scripts/loading/hourglass-sand.mjs. Change it there. */'
if (process.argv.includes('--write')) {
  const kept = readFileSync(file, 'utf8').split(MARK)[0].trimEnd()
  writeFileSync(file, `${kept}\n\n${MARK}\n${css()}`)
}
