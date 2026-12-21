import type { CSSProperties, ReactNode } from 'react'
import { BAMBOO_LEVELS, type BambooProgress } from '@/features/explore/lib/bambooProgress'
import { CULM_X, GROUND_Y, LABEL_X, SEGMENT_H, segmentWidth, STAGE } from '@/features/explore/lib/bambooGeometry'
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

type Leaf = { x: number; y: number; rot: number; len: number; tone: 1 | 2 | 3 }
type Sprig = { ox: number; branch?: [number, number]; leaves: Leaf[] }
type Layer = 'base' | 'green'

/** A lance-shaped leaf that droops towards its tip. `sag` is how far the tip hangs, to the side of `side`. */
export function leafPath(len: number, sag = 0.12) {
  const w = len * 0.13
  const s = len * sag
  return `M0 0C${len * 0.2} ${-w} ${len * 0.62} ${-w + s * 0.2} ${len} ${s}C${len * 0.66} ${w * 0.9 + s * 0.5} ${len * 0.24} ${w} 0 0Z`
}
const ribPath = (len: number, sag = 0.12) => `M${len * 0.06} 0Q${len * 0.5} ${len * sag * 0.16} ${len * 0.84} ${len * sag * 0.72}`

/** Folhas no nó do topo de cada gomo, em coordenadas do nó. O lado esquerdo do meio fica livre para o panda. */
const SPRIGS: Sprig[][] = [
  [
    { ox: -20, branch: [-62, -26], leaves: [{ x: -62, y: -26, rot: 200, len: 84, tone: 1 }, { x: -62, y: -26, rot: 228, len: 70, tone: 2 }, { x: -62, y: -26, rot: 168, len: 62, tone: 3 }] },
    { ox: 20, leaves: [{ x: 20, y: -3, rot: -42, len: 48, tone: 3 }] },
  ],
  [
    { ox: 18, branch: [44, -20], leaves: [{ x: 44, y: -20, rot: -26, len: 58, tone: 2 }, { x: 44, y: -20, rot: -60, len: 46, tone: 1 }] },
    { ox: -18, leaves: [{ x: -18, y: -3, rot: 216, len: 54, tone: 2 }] },
  ],
  [{ ox: 17, branch: [42, -16], leaves: [{ x: 42, y: -16, rot: 14, len: 56, tone: 1 }, { x: 42, y: -16, rot: -34, len: 52, tone: 3 }] }],
  [
    { ox: 16, branch: [38, -20], leaves: [{ x: 38, y: -20, rot: -22, len: 60, tone: 2 }, { x: 38, y: -20, rot: 20, len: 46, tone: 1 }] },
  ],
  [
    { ox: -15, branch: [-52, -24], leaves: [{ x: -52, y: -24, rot: 200, len: 74, tone: 1 }, { x: -52, y: -24, rot: 230, len: 60, tone: 2 }, { x: -52, y: -24, rot: 166, len: 54, tone: 3 }] },
    { ox: 15, leaves: [{ x: 15, y: -3, rot: -30, len: 44, tone: 2 }] },
  ],
  [
    { ox: 13, leaves: [{ x: 13, y: -2, rot: 24, len: 46, tone: 3 }] },
    { ox: -13, leaves: [{ x: -13, y: -2, rot: 154, len: 50, tone: 3 }] },
  ],
]

/** A ponta: o caule afina numa haste, com dois raminhos caídos para os lados. Nada de leque saindo de um ponto só. */
const SHOOT_PATH = 'M-4 2L-1.6 -70Q0 -76 1.6 -70L4 2Z'
const CROWN: { from: [number, number]; to: [number, number]; leaves: Leaf[] }[] = [
  { from: [2, -30], to: [30, -44], leaves: [{ x: 30, y: -44, rot: 16, len: 60, tone: 1 }, { x: 30, y: -44, rot: 48, len: 46, tone: 3 }] },
  { from: [-2, -50], to: [-26, -64], leaves: [{ x: -26, y: -64, rot: 160, len: 56, tone: 2 }, { x: -26, y: -64, rot: 130, len: 44, tone: 1 }] },
  { from: [0, -72], to: [0, -72], leaves: [{ x: 0, y: -72, rot: -74, len: 38, tone: 2 }] },
]

/** Capim dos dois lados do pé, atrás do caule, para não esconder o começo do verde. */
const TUFT_PATH = 'M-52 4C-48 -8 -44 -15 -38 -20C-37 -14 -35 -9 -32 -5C-31 -14 -28 -22 -22 -29L22 -24C27 -18 30 -12 31 -6C35 -11 38 -15 43 -18C45 -10 48 -3 52 4Z'

const branchPath = (ox: number, oy: number, [x, y]: [number, number]) => `M${ox} ${oy}Q${(ox + x) / 2} ${oy - 2} ${x} ${y}`

function LeafShape({ leaf, layer }: { leaf: Leaf; layer: Layer }) {
  // Gravity pulls every tip down on the page, whichever way the leaf points.
  const sag = Math.cos((leaf.rot * Math.PI) / 180) >= 0 ? 0.13 : -0.13
  return (
    <g transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.rot})`}>
      <path d={leafPath(leaf.len, sag)} className={layer === 'base' ? 'kb-leaf-base' : `kb-leaf kb-leaf--${leaf.tone}`} />
      <path d={ribPath(leaf.len, sag)} className={layer === 'base' ? 'kb-rib-base' : 'kb-rib'} />
    </g>
  )
}

/** The outline of a segment between two heights: a little thinner in the middle, wider where it meets the rings. */
function culmBand(index: number, to: number, left: number, right: number) {
  const w = segmentWidth(index)
  const waist = (y: number) => 1 - 0.1 * 4 * (y / SEGMENT_H) * (1 - y / SEGMENT_H)
  const steps = 8
  const side = (at: number, reverse: boolean) => Array.from({ length: steps + 1 }, (_, i) => {
    const y = ((reverse ? steps - i : i) / steps) * to
    return `${(at * w * waist(y)).toFixed(2)} ${(-y).toFixed(2)}`
  })
  return `M${[...side(left, false), ...side(right, true)].join('L')}Z`
}

function Culm({ index, height = SEGMENT_H, layer }: { index: number; height?: number; layer: Layer }) {
  const w = segmentWidth(index)
  const green = layer === 'green'
  return (
    <>
      <path d={culmBand(index, height, -0.5, 0.5)} className={green ? 'kb-culm' : 'kb-culm-base'} />
      <path d={culmBand(index, height, -0.5, -0.24)} className={green ? 'kb-shade' : 'kb-shade-base'} />
      {green && height > 40 ? <rect x={w * 0.22} y={-height + 16} width="3.4" height={height - 34} rx="1.7" className="kb-shine" /> : null}
    </>
  )
}

function Ring({ index, layer }: { index: number; layer: Layer }) {
  const w = segmentWidth(index) + 7
  return (
    <>
      <rect x={-w / 2} y={-4.4} width={w} height={8.8} rx={4.4} className={layer === 'base' ? 'kb-node-base' : 'kb-node'} />
      <rect x={-w / 2 + 6} y={6.2} width={w - 12} height={2.4} rx={1.2} className={layer === 'base' ? 'kb-node-base' : 'kb-node-line'} />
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

  const crown = (
    <g transform={`translate(0 ${-SEGMENT_H})`}>
      <g data-k="sprig">
        <path d={SHOOT_PATH} className="kb-culm-base" />
        {CROWN.map((twig, i) => (
          <g key={i}>
            {i < 2 ? <path d={branchPath(...twig.from, twig.to)} className="kb-branch-base kb-branch--thin" /> : null}
            {twig.leaves.map((leaf, j) => <LeafShape key={j} leaf={leaf} layer="base" />)}
          </g>
        ))}
        {complete ? (
          <g className="kb-green">
            <g className="kb-grow" style={grow(0, 0, { '--kb-delay': `${growEnd}s`, '--kb-dur': '.4s' })}><path d={SHOOT_PATH} className="kb-culm" /></g>
            {CROWN.map((twig, i) => {
              const t = growEnd + 0.22 + i * 0.16
              const tilt = twig.to[0] < 0 ? 1 : -1
              return (
                <g key={i}>
                  {i < 2 ? <path d={branchPath(...twig.from, twig.to)} className="kb-branch kb-branch--thin kb-unfurl" style={grow(...twig.from, { '--kb-delay': `${t}s`, '--kb-tilt': `${tilt * 16}deg` })} /> : null}
                  {twig.leaves.map((leaf, j) => (
                    <g key={j} className="kb-unfurl" style={grow(leaf.x, leaf.y, { '--kb-delay': `${t + 0.1 + j * LEAF_STEP}s`, '--kb-tilt': `${tilt * 22}deg` })}><LeafShape leaf={leaf} layer="green" /></g>
                  ))}
                </g>
              )
            })}
          </g>
        ) : null}
      </g>
    </g>
  )

  /** Gomo `index` com tudo que vem acima dele dentro. */
  function segmentFrom(index: number): ReactNode {
    if (index === segments.length) return null
    const { fraction } = segments[index]
    const reached = fraction === 1
    const nodeTime = timing[index].end - 0.04
    return (
      <g transform={`translate(0 ${index === 0 ? 0 : -SEGMENT_H})`}>
        <g data-k="segment">
          <Culm index={index} layer="base" />
          {fraction > 0 ? (
            <g className="kb-green">
              <g className="kb-grow" style={grow(0, 0, { '--kb-delay': `${timing[index].start}s`, '--kb-dur': `${timing[index].end - timing[index].start}s` })}>
                <Culm index={index} height={SEGMENT_H * fraction} layer="green" />
              </g>
            </g>
          ) : null}
          {index === segments.length - 1 ? crown : segmentFrom(index + 1)}
          <g transform={`translate(0 ${-SEGMENT_H})`}>
            {SPRIGS[index].map((sprig, i) => {
              const t = nodeTime
              const tilt = sprig.ox < 0 ? 1 : -1
              return (
                <g key={i} data-k="sprig" data-x={sprig.ox}>
                  {sprig.branch ? <path d={branchPath(sprig.ox, 0, sprig.branch)} className="kb-branch-base" /> : null}
                  {sprig.leaves.map((leaf, j) => <LeafShape key={j} leaf={leaf} layer="base" />)}
                  {reached ? (
                    <g className="kb-green">
                      {sprig.branch ? <path d={branchPath(sprig.ox, 0, sprig.branch)} className="kb-branch kb-unfurl" style={grow(sprig.ox, 0, { '--kb-delay': `${t}s`, '--kb-tilt': `${tilt * 18}deg` })} /> : null}
                      {sprig.leaves.map((leaf, j) => (
                        <g key={j} className="kb-unfurl" style={grow(leaf.x, leaf.y, { '--kb-delay': `${t + 0.12 + j * LEAF_STEP}s`, '--kb-tilt': `${tilt * 26}deg` })}><LeafShape leaf={leaf} layer="green" /></g>
                      ))}
                    </g>
                  ) : null}
                </g>
              )
            })}
            <Ring index={index} layer="base" />
            {reached ? <g className="kb-green"><g className="kb-pop" style={grow(0, 0, { '--kb-delay': `${nodeTime}s` })}><Ring index={index} layer="green" /></g></g> : null}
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
        <path d={TUFT_PATH} transform={`translate(${CULM_X} ${GROUND_Y})`} className="kb-tuft" />
        <g transform={`translate(${CULM_X} ${GROUND_Y})`}>{segmentFrom(0)}</g>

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

        <BambooPanda />

        {/* Folhas que caem quando o bambu leva um tapa. */}
        <g aria-hidden="true">
          {Array.from({ length: FALLING_LEAVES }, (_, i) => (
            <g key={i} data-k="fall" opacity="0"><path d={leafPath(30 + (i % 4) * 5, 0.12)} transform="translate(-16 0)" className={`kb-leaf--${(i % 3) + 1}`} /></g>
          ))}
        </g>
      </svg>
    </figure>
  )
}
