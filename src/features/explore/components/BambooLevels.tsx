import type { CSSProperties } from 'react'
import { BAMBOO_LEVELS, type BambooProgress } from '@/features/explore/lib/bambooProgress'
import './bamboo.css'

/**
 * O Explorar do membro: um bambu inteiro, desenhado para todo mundo, que começa apagado e vai
 * ficando verde do A1 (embaixo) ao C2 (em cima). Sem frases nem números: só o bambu, as folhas e
 * o nome de cada nível que o verde já alcançou. O topo verde é o inglês do dia a dia.
 *
 * O crescimento é CSS puro (transform e opacidade) e roda desde a primeira pintura, então o HTML do
 * servidor nunca pisca o estado final antes da animação. Cada gomo cresce de baixo para cima, o nó
 * fecha, as folhas abrem e o nome do nível aparece.
 */

const VB_W = 320
const VB_H = 1000
const CX = 150
const BASE_Y = 952
const TOP_Y = 112
const SEG_H = (BASE_Y - TOP_Y) / BAMBOO_LEVELS.length

/** Tempos do crescimento, em segundos. */
const START = 0.35
const SEG_DUR = 0.46
const LEAF_STEP = 0.07

type Leaf = { x: number; y: number; rot: number; len: number; w: number; tone: 1 | 2 | 3 }
type Sprig = { node: number; ox: number; oy: number; branch?: [number, number]; leaves: Leaf[] }

const segBottom = (index: number) => BASE_Y - index * SEG_H
const segWidth = (index: number) => 34 - index * 2.4
/** Nó `k`: o anel no topo do gomo k - 1 (1 = topo do A1, 6 = topo do C2). */
const nodeY = (node: number) => BASE_Y - node * SEG_H

function leafPath(len: number, w: number) {
  return `M0 0C${len * 0.24} ${-w} ${len * 0.68} ${-w * 0.78} ${len} 0C${len * 0.7} ${w * 0.46} ${len * 0.26} ${w * 0.62} 0 0Z`
}

/** Ramos e folhas de cada nó, desenhados à mão: os grandes à esquerda, os curtos à direita, longe dos nomes. */
function buildSprigs(): Sprig[] {
  const sprigs: Sprig[] = []
  const left = (node: number, reach: number, rise: number, sizes: [number, number, number]) => {
    const y = nodeY(node)
    const bx = CX - reach
    const by = y - rise
    sprigs.push({
      node, ox: CX - segWidth(node - 1) / 2, oy: y, branch: [bx, by],
      leaves: [
        { x: bx, y: by, rot: 202, len: sizes[0], w: sizes[0] * 0.16, tone: 1 },
        { x: bx, y: by, rot: 232, len: sizes[1], w: sizes[1] * 0.16, tone: 2 },
        { x: bx, y: by, rot: 168, len: sizes[2], w: sizes[2] * 0.17, tone: 3 },
      ],
    })
  }
  const right = (node: number, sizes: [number, number]) => {
    const y = nodeY(node)
    const ox = CX + segWidth(node - 1) / 2
    const bx = ox + 22
    const by = y - 18
    sprigs.push({
      node, ox, oy: y, branch: [bx, by],
      leaves: [
        { x: bx, y: by, rot: -30, len: sizes[0], w: sizes[0] * 0.18, tone: 2 },
        { x: bx, y: by, rot: -64, len: sizes[1], w: sizes[1] * 0.18, tone: 1 },
      ],
    })
  }
  const lone = (node: number, side: 'l' | 'r', len: number, rot: number) => {
    const y = nodeY(node) - 4
    const ox = side === 'l' ? CX - segWidth(node - 1) / 2 : CX + segWidth(node - 1) / 2
    sprigs.push({ node, ox, oy: y, leaves: [{ x: ox, y, rot, len, w: len * 0.18, tone: 3 }] })
  }

  left(1, 46, 24, [96, 80, 70]); lone(1, 'r', 50, -46)
  right(2, [56, 46]); lone(2, 'l', 62, 214)
  left(3, 52, 26, [100, 82, 72])
  right(4, [52, 42]); lone(4, 'l', 68, 220)
  left(5, 44, 22, [86, 70, 62])
  lone(6, 'r', 46, 28); lone(6, 'l', 54, 150)
  return sprigs
}

const SPRIGS = buildSprigs()
const LABEL_X = 248

/**
 * A ponta do bambu: o caule afina numa haste fina, com dois raminhos de folhas caídas para os lados
 * e uma folha estreita no alto. Nada de leque saindo de um ponto só.
 */
const SHOOT_TOP = TOP_Y - 78
const SHOOT_PATH = `M${CX - 3.2} ${TOP_Y + 4}L${CX - 1.4} ${SHOOT_TOP + 4}Q${CX} ${SHOOT_TOP - 2} ${CX + 1.4} ${SHOOT_TOP + 4}L${CX + 3.2} ${TOP_Y + 4}Z`
type Twig = { from: [number, number]; to: [number, number]; leaves: Leaf[] }
const CROWN_TWIGS: Twig[] = [
  {
    from: [CX + 2, TOP_Y - 30], to: [CX + 30, TOP_Y - 44],
    leaves: [
      { x: CX + 30, y: TOP_Y - 44, rot: 18, len: 66, w: 10, tone: 1 },
      { x: CX + 30, y: TOP_Y - 44, rot: 52, len: 50, w: 8.5, tone: 3 },
    ],
  },
  {
    from: [CX - 2, TOP_Y - 52], to: [CX - 26, TOP_Y - 66],
    leaves: [
      { x: CX - 26, y: TOP_Y - 66, rot: 160, len: 60, w: 9.5, tone: 2 },
      { x: CX - 26, y: TOP_Y - 66, rot: 128, len: 46, w: 8, tone: 1 },
    ],
  },
  { from: [CX, SHOOT_TOP + 2], to: [CX, SHOOT_TOP + 2], leaves: [{ x: CX, y: SHOOT_TOP + 2, rot: -72, len: 40, w: 6, tone: 2 }] },
]
const twigPath = (twig: Twig) => twig.from[0] === twig.to[0] && twig.from[1] === twig.to[1]
  ? null
  : `M${twig.from[0]} ${twig.from[1]}Q${(twig.from[0] + twig.to[0]) / 2} ${twig.to[1] + 2} ${twig.to[0]} ${twig.to[1]}`

function LeafShape({ leaf, layer }: { leaf: Leaf; layer: 'base' | 'green' }) {
  return (
    <g transform={`translate(${leaf.x} ${leaf.y}) rotate(${leaf.rot})`}>
      <path d={leafPath(leaf.len, leaf.w)} className={layer === 'base' ? 'kb-leaf-base' : `kb-leaf kb-leaf--${leaf.tone}`} />
      <path d={`M${leaf.len * 0.08} 0L${leaf.len * 0.86} ${-leaf.w * 0.1}`} className={layer === 'base' ? 'kb-rib-base' : 'kb-rib'} />
    </g>
  )
}

function Culm({ index, height, layer }: { index: number; height?: number; layer: 'base' | 'green' }) {
  const w = segWidth(index)
  const bottom = segBottom(index)
  const h = height ?? SEG_H
  const top = bottom - h
  const x = CX - w / 2
  const r = Math.min(7, h / 2)
  return (
    <>
      <rect x={x} y={top} width={w} height={h} rx={r} className={layer === 'base' ? 'kb-culm-base' : 'kb-culm'} />
      <rect x={x + 3} y={top + Math.min(8, h / 3)} width={w * 0.24} height={Math.max(0, h - Math.min(16, (h * 2) / 3))} rx={w * 0.12} className={layer === 'base' ? 'kb-shade-base' : 'kb-shade'} />
      {layer === 'green' ? <rect x={x + w - 7} y={top + Math.min(10, h / 3)} width={3} height={Math.max(0, h - Math.min(22, (h * 2) / 3))} rx={1.5} className="kb-shine" /> : null}
    </>
  )
}

function Node({ node, layer }: { node: number; layer: 'base' | 'green' }) {
  const w = segWidth(node - 1) + 7
  const y = nodeY(node)
  return <rect x={CX - w / 2} y={y - 4} width={w} height={8} rx={4} className={layer === 'base' ? 'kb-node-base' : 'kb-node'} />
}

function sprigPath(sprig: Sprig) {
  return sprig.branch ? `M${sprig.ox} ${sprig.oy}Q${(sprig.ox + sprig.branch[0]) / 2} ${sprig.oy - 2} ${sprig.branch[0]} ${sprig.branch[1]}` : null
}

/** Início e fim do crescimento de cada gomo: os cheios levam SEG_DUR, o atual leva a parte dele. */
function growTimeline(fractions: number[]) {
  return fractions.reduce<{ start: number; end: number }[]>((acc, fraction) => {
    const start = acc.length > 0 ? acc[acc.length - 1].end : START
    const duration = fraction > 0 ? Math.max(0.18, SEG_DUR * fraction) : 0
    return [...acc, { start, end: start + duration }]
  }, [])
}

export default function BambooLevels({ progress }: { progress: BambooProgress }) {
  const { currentIndex, levelFraction, complete } = progress

  // Quando cada gomo começa e termina de crescer: os aprovados inteiros, o atual pela fração.
  const segments = BAMBOO_LEVELS.map((level, index) => {
    const fraction = complete || index < currentIndex ? 1 : index === currentIndex ? levelFraction : 0
    return { level, index, fraction }
  })
  const timing = growTimeline(segments.map((segment) => segment.fraction))
  const growEnd = timing[timing.length - 1].end

  /** Um nó fecha quando o gomo de baixo dele está inteiro. */
  const nodeReached = (node: number) => segments[node - 1]?.fraction === 1
  const nodeTime = (node: number) => timing[node - 1].end - 0.04

  const labelLevels = segments.filter((segment) => complete || segment.index <= currentIndex)
  const percent = Math.round(progress.total * 100)
  const summary = complete
    ? 'Seu bambu está todo verde, do A1 ao C2.'
    : `Seu bambu: nível ${progress.currentLevel}, ${percent}% do caminho até o topo.`

  return (
    <figure className="kb" data-complete={complete || undefined}>
      <svg viewBox={`0 0 ${VB_W} ${VB_H}`} className="kb-svg" role="img" aria-labelledby="kb-title">
        <title id="kb-title">{summary}</title>

        <ellipse cx={CX} cy={BASE_Y + 8} rx={78} ry={10} className="kb-ground" />

        {/* O bambu inteiro, apagado: é o mesmo para todo membro. */}
        <g className="kb-base">
          <path d={SHOOT_PATH} className="kb-culm-base" />
          {CROWN_TWIGS.map((twig, i) => (
            <g key={`cb-${i}`}>
              {twigPath(twig) ? <path d={twigPath(twig)!} className="kb-branch-base kb-branch--thin" /> : null}
              {twig.leaves.map((leaf, j) => <LeafShape key={j} leaf={leaf} layer="base" />)}
            </g>
          ))}
          {SPRIGS.map((sprig, i) => (
            <g key={`sb-${i}`}>
              {sprigPath(sprig) ? <path d={sprigPath(sprig)!} className="kb-branch-base" /> : null}
              {sprig.leaves.map((leaf, j) => <LeafShape key={j} leaf={leaf} layer="base" />)}
            </g>
          ))}
          {segments.map((segment) => <Culm key={segment.level} index={segment.index} layer="base" />)}
          {BAMBOO_LEVELS.map((_, i) => <Node key={i} node={i + 1} layer="base" />)}
        </g>

        {/* O verde: gomo por gomo, de baixo para cima. */}
        <g className="kb-green">
          {segments.map((segment, i) => segment.fraction > 0 ? (
            <g
              key={segment.level}
              className="kb-grow"
              style={{ transformOrigin: `${CX}px ${segBottom(i)}px`, '--kb-delay': `${timing[i].start}s`, '--kb-dur': `${timing[i].end - timing[i].start}s` } as CSSProperties}
            >
              <Culm index={i} height={SEG_H * segment.fraction} layer="green" />
            </g>
          ) : null)}

          {SPRIGS.filter((sprig) => nodeReached(sprig.node)).map((sprig, i) => {
            const t = nodeTime(sprig.node)
            const origin = `${sprig.ox}px ${sprig.oy}px`
            const side = sprig.ox < CX ? 1 : -1
            return (
              <g key={`sg-${i}`} className="kb-sprig" style={{ transformOrigin: origin }}>
                {sprigPath(sprig) ? <path d={sprigPath(sprig)!} className="kb-branch kb-unfurl" style={{ transformOrigin: origin, '--kb-delay': `${t}s`, '--kb-tilt': `${side * 18}deg` } as CSSProperties} /> : null}
                {sprig.leaves.map((leaf, j) => (
                  <g
                    key={j}
                    className="kb-unfurl"
                    style={{ transformOrigin: `${leaf.x}px ${leaf.y}px`, '--kb-delay': `${t + 0.12 + j * LEAF_STEP}s`, '--kb-tilt': `${side * 26}deg` } as CSSProperties}
                  >
                    <LeafShape leaf={leaf} layer="green" />
                  </g>
                ))}
              </g>
            )
          })}

          {BAMBOO_LEVELS.map((_, i) => nodeReached(i + 1) ? (
            <g key={`ng-${i}`} className="kb-pop" style={{ transformOrigin: `${CX}px ${nodeY(i + 1)}px`, '--kb-delay': `${nodeTime(i + 1)}s` } as CSSProperties}>
              <Node node={i + 1} layer="green" />
            </g>
          ) : null)}

          {complete ? (
            <g className="kb-sprig" style={{ transformOrigin: `${CX}px ${TOP_Y}px` }}>
              <g className="kb-grow" style={{ transformOrigin: `${CX}px ${TOP_Y + 4}px`, '--kb-delay': `${growEnd}s`, '--kb-dur': '.4s' } as CSSProperties}>
                <path d={SHOOT_PATH} className="kb-culm" />
              </g>
              {CROWN_TWIGS.map((twig, j) => {
                const t = growEnd + 0.22 + j * 0.16
                const side = twig.to[0] < CX ? 1 : -1
                return (
                  <g key={`cg-${j}`}>
                    {twigPath(twig) ? <path d={twigPath(twig)!} className="kb-branch kb-branch--thin kb-unfurl" style={{ transformOrigin: `${twig.from[0]}px ${twig.from[1]}px`, '--kb-delay': `${t}s`, '--kb-tilt': `${side * 16}deg` } as CSSProperties} /> : null}
                    {twig.leaves.map((leaf, k) => (
                      <g
                        key={k}
                        className="kb-unfurl"
                        style={{ transformOrigin: `${leaf.x}px ${leaf.y}px`, '--kb-delay': `${t + 0.1 + k * LEAF_STEP}s`, '--kb-tilt': `${side * 22}deg` } as CSSProperties}
                      >
                        <LeafShape leaf={leaf} layer="green" />
                      </g>
                    ))}
                  </g>
                )
              })}
            </g>
          ) : null}
        </g>

        {/* O nome de cada nível que o verde já alcançou, ao lado do gomo. */}
        <g className="kb-labels" aria-hidden="true">
          {labelLevels.map((segment) => {
            const i = segment.index
            const current = !complete && i === currentIndex
            // O nível atual acompanha a ponta do verde; os aprovados ficam no meio do gomo deles.
            const y = current
              ? Math.min(segBottom(i) - 26, Math.max(segBottom(i) - SEG_H + 26, segBottom(i) - SEG_H * segment.fraction))
              : segBottom(i) - SEG_H / 2
            const delay = current ? timing[i].end + 0.05 : timing[i].start + 0.14
            // Os nomes ficam numa coluna depois das folhas da direita, para nunca encostar nelas.
            return (
              <g
                key={segment.level}
                className={current ? 'kb-label kb-label--current' : 'kb-label'}
                style={{ '--kb-delay': `${delay}s`, transformOrigin: `${LABEL_X}px ${y}px` } as CSSProperties}
              >
                <text x={LABEL_X} y={y} dominantBaseline="central" className="kb-label-text">{segment.level}</text>
              </g>
            )
          })}
        </g>
      </svg>
    </figure>
  )
}

