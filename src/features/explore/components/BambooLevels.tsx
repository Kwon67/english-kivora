import type { CSSProperties, ReactNode } from 'react'
import { BAMBOO_LEVELS, type BambooProgress } from '@/features/explore/lib/bambooProgress'
import { CULM_X, GROUND_Y, LABEL_X, SEGMENT_H, STAGE } from '@/features/explore/lib/bambooGeometry'
import { culmBand, culmHalf, leafShape, ringBand, twigPath, twigPoint, type LeafShape } from '@/features/explore/lib/bambooShapes'
import BambooPanda from './BambooPanda'
import './bamboo.css'

/**
 * O bambu do membro: um gomo por nível, do A1 (embaixo) ao C2 (em cima). Ele começa apagado e o verde sobe com as
 * frases estudadas. O Bambu, o panda do Kivora, sobe nele e se segura quando o bambu leva um tapa (BambooPlay.tsx).
 *
 * Os gomos são aninhados: cada um nasce no topo do anterior, com a origem no centro da sua base. Girar um pouquinho
 * cada gomo entorta o bambu inteiro numa curva, sem peça solta: folha, nó e verde andam junto com o gomo.
 *
 * O crescimento do verde é CSS puro (transform e opacidade), do A1 até o nível do membro.
 */

/** Tempos do crescimento, em segundos. */
const START = 0.35
const SEG_DUR = 0.46
const LEAF_STEP = 0.07
export const FALLING_LEAVES = 22

type Layer = 'dim' | 'lit'
/** `tone` 1 is the leaf nearest the light, 3 the one furthest back. x and y are where it leaves the twig. */
type Leaf = { x: number; y: number; len: number; shape: LeafShape; tone: 1 | 2 | 3 }
type Sprig = { ox: number; oy: number; twig: string; leaves: Leaf[] }

/** t: place on the twig (1 is its end), then angle, droop, length and tone. Back to front. */
type LeafPlan = [t: number, degrees: number, droop: number, length: number, tone: 1 | 2 | 3]
type SprigPlan = { side: -1 | 1; bend: [number, number]; to: [number, number]; leaves: LeafPlan[]; thick?: number }

/** A twig grows from the axil of its node, right above the ring, on one side. Plans are written for the right side. */
function sprig(half: number, { side, bend, to, leaves, thick = 5 }: SprigPlan): Sprig {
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

/** The sprigs climb the culm on alternate sides, one node each. The panda's node has none on its side. */
const PLANS: SprigPlan[][] = [
  [{ side: -1, bend: [22, -30], to: [52, -38], leaves: [[0.62, -52, 46, 58, 3], [0.8, 34, 34, 56, 3], [1, -34, 52, 74, 2], [1, 6, 44, 84, 1]] }],
  [{ side: 1, bend: [16, -26], to: [40, -34], leaves: [[0.66, 40, 30, 50, 3], [0.72, -56, 48, 52, 2], [1, 8, 46, 68, 1]] }],
  [],
  [{ side: 1, bend: [16, -28], to: [40, -38], leaves: [[0.62, -58, 44, 50, 3], [0.8, 36, 32, 52, 3], [1, -28, 52, 62, 2], [1, 12, 44, 70, 1]] }],
  [{ side: -1, bend: [18, -30], to: [44, -42], leaves: [[0.66, 38, 30, 54, 3], [0.7, -54, 46, 56, 3], [1, -26, 54, 70, 2], [1, 14, 42, 78, 1]] }],
  [],
]
const SPRIGS = PLANS.map((plans, index) => plans.map((plan) => sprig(culmHalf(index, SEGMENT_H), plan)))

/** The tip: the same taper goes on through three short joints and ends in leaves that fall to both sides. */
const TIP = [{ y: 0, w: 25 }, { y: 44, w: 17 }, { y: 80, w: 10.5 }, { y: 108, w: 4 }]
const TIP_JOINTS = TIP.slice(1).map((top, i) => ({ foot: TIP[i], top }))
const CROWN: Sprig[] = [
  { ...sprig(7.5, { side: 1, bend: [14, -18], to: [30, -24], thick: 3.6, leaves: [[0.7, 44, 28, 42, 3], [1, -20, 50, 54, 2], [1, 18, 40, 58, 1]] }), oy: -5 },
  { ...sprig(4.5, { side: -1, bend: [12, -16], to: [26, -20], thick: 3.2, leaves: [[0.7, 44, 28, 40, 3], [1, -22, 50, 50, 2], [1, 16, 42, 56, 1]] }), oy: -5 },
]
const CROWN_Y = [44, 80]
const TOP_LEAVES: Leaf[] = ([[-112, 58, 44, 3], [-62, 62, 52, 2], [-86, 30, 46, 1]] as const).map(([degrees, droop, len, tone]) => ({ x: 0, y: 0, len, tone, shape: leafShape(len, degrees, droop) }))

/** Blades of grass at the foot, from the culm outwards: x, height, lean. */
const GRASS = [[-20, 22, -9], [-29, 30, -15], [-39, 17, -13], [21, 26, 11], [31, 18, 14], [40, 25, 20]] as const
const bladePath = ([x, h, lean]: readonly [number, number, number]) => `M${x - 3.4} 5Q${x - 2.4 + lean * 0.2} ${-h * 0.6} ${x + lean} ${-h}Q${x + 3.4 + lean * 0.3} ${-h * 0.45} ${x + 3.4} 5Z`

const FALL_SHAPES = [leafShape(34, -8, 20), leafShape(40, -10, 26), leafShape(30, -6, 14)]

function LeafBlade({ leaf, layer }: { leaf: Leaf; layer: Layer }) {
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
function Culm({ index, height = SEGMENT_H, layer }: { index: number; height?: number; layer: Layer }) {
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
function Ring({ half, scale = 1, layer }: { half: number; scale?: number; layer: Layer }) {
  return (
    <>
      <path d={ringBand(half - 2.4 * scale, 6.2 * scale, 5.2 * scale)} className={`kb-${layer}-bloom`} />
      <path d={ringBand(half - 1 * scale, 0, 7.6 * scale)} className={`kb-${layer}-ring`} />
      <path d={ringBand(half - 1 * scale, -1.2 * scale, 2.2 * scale, -0.3, 0.8)} className={`kb-${layer}-ridge`} />
    </>
  )
}

/** Início e fim do crescimento de cada gomo: os cheios levam SEG_DUR, o atual leva a parte dele. */
function growTimeline(fractions: number[]) {
  return fractions.reduce<{ start: number; end: number }[]>((acc, fraction) => {
    const start = acc.length > 0 ? acc[acc.length - 1].end : START
    const duration = fraction > 0 ? Math.max(0.18, SEG_DUR * fraction) : 0
    return [...acc, { start, end: start + duration }]
  }, [])
}

const grow = (x: number, y: number, vars: Record<string, string>) => ({ transformOrigin: `${x}px ${y}px`, ...vars }) as CSSProperties

/** A sprig. Once the green reaches its node it sprouts in place of the pale one. */
function Sprout({ plant, lit, at }: { plant: Sprig; lit: boolean; at: number }) {
  const layer: Layer = lit ? 'lit' : 'dim'
  const tilt = plant.ox < 0 ? 1 : -1
  return (
    <g data-k="sprig" data-x={plant.ox.toFixed(1)} data-y={plant.oy}>
      <g className={lit ? 'kb-green' : undefined}>
        <g className={lit ? 'kb-unfurl' : undefined} style={lit ? grow(plant.ox, plant.oy, { '--kb-delay': `${at}s`, '--kb-tilt': `${tilt * 18}deg` }) : undefined}>
          <path d={plant.twig} className={`kb-${layer}-twig`} />
        </g>
        {plant.leaves.map((leaf, i) => (
          <g key={i} className={lit ? 'kb-unfurl' : undefined} style={lit ? grow(leaf.x, leaf.y, { '--kb-delay': `${at + 0.12 + i * LEAF_STEP}s`, '--kb-tilt': `${tilt * 26}deg` }) : undefined}>
            <LeafBlade leaf={leaf} layer={layer} />
          </g>
        ))}
      </g>
    </g>
  )
}

export default function BambooLevels({ progress }: { progress: BambooProgress }) {
  const { currentIndex, levelFraction, complete } = progress
  const segments = BAMBOO_LEVELS.map((level, index) => {
    const fraction = complete || index < currentIndex ? 1 : index === currentIndex ? levelFraction : 0
    return { level, index, fraction }
  })
  const timing = growTimeline(segments.map((segment) => segment.fraction))
  const growEnd = timing[timing.length - 1].end

  const percent = Math.round(progress.total * 100)
  const summary = complete
    ? 'Seu bambu está todo verde, do A1 ao C2. O panda Bambu sobe nele.'
    : `Seu bambu: nível ${progress.currentLevel}, ${percent}% do caminho até o topo. O panda Bambu sobe nele.`

  const tipLayer: Layer = complete ? 'lit' : 'dim'
  const crown = (
    <g transform={`translate(0 ${-SEGMENT_H})`}>
      <g className={complete ? 'kb-green' : undefined}>
        <g className={complete ? 'kb-grow' : undefined} style={complete ? grow(0, 0, { '--kb-delay': `${growEnd}s`, '--kb-dur': '.5s' }) : undefined}>
          {TIP_JOINTS.map(({ foot, top }, i) => (
            <g key={i}>
              <path d={`M${-foot.w / 2} ${-foot.y}L${-top.w / 2} ${-top.y}H${top.w / 2}L${foot.w / 2} ${-foot.y}Z`} className={`kb-${tipLayer}-culm`} />
              <path d={`M${-foot.w / 2} ${-foot.y}L${-top.w / 2} ${-top.y}H${-top.w * 0.21}L${-foot.w * 0.21} ${-foot.y}Z`} className={`kb-${tipLayer}-shade`} />
            </g>
          ))}
          {TIP.slice(1, 3).map(({ y, w }, i) => <g key={i} transform={`translate(0 ${-y})`}><Ring half={w / 2} scale={0.62 - i * 0.14} layer={tipLayer} /></g>)}
        </g>
      </g>
      {CROWN.map((plant, i) => <g key={i} transform={`translate(0 ${-CROWN_Y[i]})`}><Sprout plant={plant} lit={complete} at={growEnd + 0.3 + i * 0.14} /></g>)}
      <g transform={`translate(0 ${-TIP[3].y + 1})`}>
        <Sprout plant={{ ox: 0, oy: 0, twig: '', leaves: TOP_LEAVES }} lit={complete} at={growEnd + 0.5} />
      </g>
    </g>
  )

  /** Gomo `index` com tudo que vem acima dele dentro. */
  function segmentFrom(index: number): ReactNode {
    if (index === segments.length) return null
    const { fraction } = segments[index]
    const reached = fraction === 1
    const nodeTime = timing[index].end - 0.04
    const half = culmHalf(index, SEGMENT_H)
    return (
      <g transform={`translate(0 ${index === 0 ? 0 : -SEGMENT_H})`}>
        <g data-k="segment">
          <Culm index={index} layer="dim" />
          {fraction > 0 ? (
            <g className="kb-green">
              <g className="kb-grow" style={grow(0, 0, { '--kb-delay': `${timing[index].start}s`, '--kb-dur': `${timing[index].end - timing[index].start}s` })}>
                <Culm index={index} height={SEGMENT_H * fraction} layer="lit" />
              </g>
            </g>
          ) : null}
          {index === segments.length - 1 ? crown : segmentFrom(index + 1)}
          <g transform={`translate(0 ${-SEGMENT_H})`}>
            {SPRIGS[index].map((plant, i) => <Sprout key={i} plant={plant} lit={reached} at={nodeTime} />)}
            <Ring half={half} layer="dim" />
            {reached ? <g className="kb-green"><g className="kb-pop" style={grow(0, 0, { '--kb-delay': `${nodeTime}s` })}><Ring half={half} layer="lit" /></g></g> : null}
          </g>
        </g>
      </g>
    )
  }

  return (
    <figure className="kb" data-complete={complete || undefined}>
      <svg viewBox={`0 0 ${STAGE.width} ${STAGE.height}`} className="kb-svg" role="img" aria-labelledby="kb-title">
        <title id="kb-title">{summary}</title>

        <path d={`M-900 1400V${GROUND_Y + 22}C-300 ${GROUND_Y - 34} 60 ${GROUND_Y - 14} ${CULM_X} ${GROUND_Y - 8}C420 ${GROUND_Y + 2} 760 ${GROUND_Y - 30} 1300 ${GROUND_Y + 18}V1400Z`} className="kb-ground" />
        <g transform={`translate(${CULM_X} ${GROUND_Y})`}>
          {segmentFrom(0)}
          <g className="kb-grass">{GRASS.map((blade) => <path key={blade[0]} d={bladePath(blade)} />)}</g>
        </g>

        {/* O nome de cada nível que o verde já alcançou, ao lado do gomo. */}
        <g className="kb-labels" aria-hidden="true">
          {segments.filter((segment) => complete || segment.index <= currentIndex).map(({ level, index, fraction }) => {
            const current = !complete && index === currentIndex
            const bottom = GROUND_Y - index * SEGMENT_H
            // O nível atual acompanha a ponta do verde; os aprovados ficam no meio do gomo deles.
            const y = current ? bottom - Math.min(SEGMENT_H - 22, Math.max(44, SEGMENT_H * fraction)) : bottom - SEGMENT_H / 2
            const delay = current ? timing[index].end + 0.05 : timing[index].start + 0.14
            return (
              <g key={level} className={current ? 'kb-label kb-label--current' : 'kb-label'} style={grow(LABEL_X, y, { '--kb-delay': `${delay}s` })}>
                <text x={LABEL_X} y={y} dominantBaseline="central" className="kb-label-text">{level}</text>
              </g>
            )
          })}
        </g>

        {/* Folhas que caem quando o bambu leva um tapa. Passam por trás do panda, para não cobrir o rosto dele. */}
        <g aria-hidden="true">
          {Array.from({ length: FALLING_LEAVES }, (_, i) => (
            <g key={i} data-k="fall" opacity="0"><g transform="translate(-17 0)"><path d={FALL_SHAPES[i % 3].full} className={`kb-lit-leaf${(i % 3) + 1}`} /><path d={FALL_SHAPES[i % 3].shade} className={`kb-lit-fold${(i % 3) + 1}`} /></g></g>
          ))}
        </g>

        <BambooPanda />
      </svg>
    </figure>
  )
}
