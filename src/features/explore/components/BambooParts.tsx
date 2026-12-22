import { SEGMENT_H } from '@/features/explore/lib/bambooGeometry'
import { culmBand, culmHalf, leafShape, ringBand, twigPath, twigPoint, type LeafShape } from '@/features/explore/lib/bambooShapes'
import './bamboo.css'

/**
 * The pieces of Kivora's bamboo: one joint of culm, the ring that closes it, a twig and its leaves. Any screen that
 * draws bamboo builds it from these, so there is a single bamboo on the site. Everything goes inside an <svg>.
 *
 * <Culm index={0} layer="lit" /> stands on 0 0 and grows up to -SEGMENT_H; the next joint and the ring go there:
 * <g transform={`translate(0 ${-SEGMENT_H})`}><Ring half={culmHalf(0, SEGMENT_H)} layer="lit" /></g>
 */

/** `dim` is the pale green of what is still to grow, `lit` the green already won. */
export type Layer = 'dim' | 'lit'
/** `tone` 1 is the leaf nearest the light, 3 the one furthest back. x and y are where it leaves the twig. */
export type Leaf = { x: number; y: number; len: number; shape: LeafShape; tone: 1 | 2 | 3 }
export type Sprig = { ox: number; oy: number; twig: string; leaves: Leaf[] }

/** t: place on the twig (1 is its end), then angle, droop, length and tone. Back to front. */
type LeafPlan = [t: number, degrees: number, droop: number, length: number, tone: 1 | 2 | 3]
export type SprigPlan = { side: -1 | 1; bend: [number, number]; to: [number, number]; leaves: LeafPlan[]; thick?: number }

/** A twig grows from the axil of its node, right above the ring, on one side. Plans are written for the right side. */
export function sprig(half: number, { side, bend, to, leaves, thick = 5 }: SprigPlan): Sprig {
  const from: [number, number] = [side * (half - thick * 0.5), -5.5]
  const b: [number, number] = [side * (half + bend[0]), bend[1]]
  const end: [number, number] = [side * (half + to[0]), to[1]]
  return {
    ox: from[0], oy: from[1], twig: twigPath(from, b, end, thick, 1.8),
    leaves: leaves.map(([t, degrees, droop, len, tone]) => {
      const [x, y] = twigPoint(from, b, end, t)
      return { x, y, len, tone, shape: leafShape(len, side === 1 ? degrees : 180 - degrees, droop) }
    }),
  }
}

export function LeafBlade({ leaf, layer }: { leaf: Leaf; layer: Layer }) {
  return (
    <g transform={`translate(${leaf.x.toFixed(2)} ${leaf.y.toFixed(2)})`}>
      <g data-k="leaf" data-l={leaf.len}>
        <path d={leaf.shape.full} className={`kb-${layer}-leaf${leaf.tone}`} />
        <path d={leaf.shape.shade} className={`kb-${layer}-fold${leaf.tone}`} />
      </g>
    </g>
  )
}

/** Light from the right: a shaded edge on the left, a long glint and a short one on the right. */
export function Culm({ index, height = SEGMENT_H, layer }: { index: number; height?: number; layer: Layer }) {
  const glint = culmHalf(index, SEGMENT_H / 2) * 0.52
  return (
    <>
      <path d={culmBand(index, -1, 1, height)} className={`kb-${layer}-culm`} />
      <path d={culmBand(index, -1, -0.42, height)} className={`kb-${layer}-shade`} />
      {height > 60 ? <path d={`M${glint} ${-height + 27}V${-Math.max(36, height * 0.42)}`} className={`kb-${layer}-glint`} /> : null}
      {height > 60 ? <path d={`M${glint} ${-Math.max(27, height * 0.42 - 9)}v3`} className={`kb-${layer}-glint`} /> : null}
    </>
  )
}

/** A node: the pale bloom under it, the scar and the ridge, each a ring at the width of the culm there. */
export function Ring({ half, scale = 1, layer }: { half: number; scale?: number; layer: Layer }) {
  return (
    <>
      <path d={ringBand(half - 2.4 * scale, 6.2 * scale, 5.2 * scale)} className={`kb-${layer}-bloom`} />
      <path d={ringBand(half - 1 * scale, 0, 7.6 * scale)} className={`kb-${layer}-ring`} />
      <path d={ringBand(half - 1 * scale, -1.2 * scale, 2.2 * scale, -0.3, 0.8)} className={`kb-${layer}-ridge`} />
    </>
  )
}
