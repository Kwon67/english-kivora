'use client'

import './song.css'
import { useCallback, useRef, useSyncExternalStore, type PointerEvent } from 'react'
import { Play } from 'lucide-react'
import { gsap, useGSAP } from '@/lib/gsap'
import { DEFAULT_MATE, mateFromCookies } from '@/lib/mateCookie'
import { playHits } from '@/lib/sound/player'
import { melodyNote, songHits, type SongStep } from '@/lib/sound/score'
import { songCanes, SONG_STAGE, type Cane } from '@/lib/sound/song'
import { Culm, LeafBlade, Ring, type Leaf } from '@/features/explore/components/BambooParts'
import { culmWidth, SEGMENT_H } from '@/features/explore/lib/bambooGeometry'
import { culmHalf, leafShape } from '@/features/explore/lib/bambooShapes'
import { CHARACTER_ART } from '@/features/profile/characters/characterArt'
import { performSong, pluckCane } from './performance'

const never = () => () => undefined
/** O tempo da página chegar antes de a música começar. */
const OPENING = 0.4

/** Quanto do pé fica atrás do chão. */
const ROOT = 8

/** Uma folha de cada lado, uma o espelho exato da outra. `x` é a metade da largura do nó de onde elas saem. */
function pair(x: number, up: number, droop: number, len: number, tone: Leaf['tone']): Leaf[] {
  return [180 + up, -up].map((degrees, side) => ({ x: side ? x : -x, y: 0, len, tone, shape: leafShape(len, degrees, droop, len * 0.16) }))
}

function Leaves({ y, leaves, part }: { y: number; leaves: Leaf[]; part: 'leaf' | 'bloom' }) {
  return leaves.map((leaf, i) => (
    <g key={i} transform={`translate(${leaf.x.toFixed(2)} ${y.toFixed(2)})`}><g data-s={part} data-side={Math.sign(leaf.x)}><LeafBlade leaf={{ ...leaf, x: 0 }} layer="lit" /></g></g>
  ))
}

/**
 * Um bambu da home em miniatura, com as mesmas peças: gomos retos que afinam até a ponta, e toda folha tem o seu par.
 * Quem tropeçou e voltou cresce claro embaixo e verde dali para cima. A frase que não entrou fica só no primeiro gomo.
 */
function CaneArt({ cane, gap }: { cane: Cane; gap: number }) {
  const { width, height, kind } = cane
  const low = kind === 'low'
  const unit = width / culmWidth(SEGMENT_H / 2)
  const tip = low ? 0 : 12 + width * 1.5
  const trunk = height - tip + ROOT
  const joints = low ? 1 : Math.min(5, Math.max(kind === 'recovered' ? 2 : 1, Math.round(trunk / (9 + width * 1.8))))
  const joint = trunk / joints
  const pale = low ? 1 : kind === 'recovered' ? Math.ceil(joints / 3) : 0
  const layer = (at: number) => (at < pale ? 'dim' as const : 'lit' as const)
  const half = (at: number) => culmHalf(at, SEGMENT_H)
  // A ponta afina em dois gomos curtos, como a da home.
  const stages = [{ y: 0, w: half(joints - 1) * unit * 0.8 }, { y: tip * 0.5, w: width * 0.26 }, { y: tip, w: 0.5 }]
  const len = 8 + width * 0.95
  return (
    <g transform={`translate(0 ${ROOT})`}>
      {Array.from({ length: joints }, (_, at) => (
        <g key={at} transform={`translate(0 ${-joint * at}) scale(${unit} ${joint / SEGMENT_H})`}><Culm index={at} layer={layer(at)} /></g>
      ))}
      {low ? null : (
        <g transform={`translate(0 ${-trunk})`}>
          {[0, 1].map((at) => {
            const [foot, top] = [stages[at], stages[at + 1]]
            return (
              <g key={at}>
                <path d={`M${-foot.w} ${-foot.y}L${-top.w} ${-top.y}H${top.w}L${foot.w} ${-foot.y}Z`} className="kb-lit-culm" />
                <path d={`M${-foot.w} ${-foot.y}L${-top.w} ${-top.y}H${-top.w * 0.42}L${-foot.w * 0.42} ${-foot.y}Z`} className="kb-lit-shade" />
              </g>
            )
          })}
          <g transform={`translate(0 ${-stages[1].y}) scale(${unit})`}><Ring half={stages[1].w / unit + 1} scale={0.7} layer="lit" /></g>
          <Leaves part="bloom" y={-tip + 1} leaves={[{ x: 0, y: 0, len, tone: 3, shape: leafShape(len * 0.9, -90, 0, len * 0.15) }, ...pair(0.01, 58, 56, len * 0.86, 2)]} />
          <Leaves part="bloom" y={-stages[1].y - 1} leaves={pair(stages[1].w * 0.8, 40, 74, len * 1.15, 1)} />
          {/* Só onde cabem sem passar por cima do bambu vizinho. */}
          {gap > 9 ? <Leaves part="leaf" y={-1} leaves={pair(half(joints - 1) * unit * 0.8, 40, 70, Math.min(len * 1.1, gap), 2)} /> : null}
        </g>
      )}
      {Array.from({ length: joints }, (_, at) => (
        <g key={at} transform={`translate(0 ${-joint * (at + 1)}) scale(${unit})`}><Ring half={half(at)} layer={layer(at)} /></g>
      ))}
    </g>
  )
}

/**
 * O fim de uma lição, de uma prova ou da Revisão. Cada frase acertada tocou uma nota no caminho; aqui cada uma vira um
 * bambu, eles crescem no tempo da música que as respostas fizeram, e o personagem do aluno pula no motivo do Kivora.
 * Depois o bambu é um instrumento: passar o dedo toca.
 *
 * Nada espera por isto. A cena pronta é o desenho parado, e com menos movimento é ela que aparece.
 */
export default function LessonSong({ steps, ending = 'signature' }: { steps: SongStep[]; ending?: 'signature' | 'rest' }) {
  const root = useRef<HTMLElement>(null)
  const stop = useRef<() => void>(() => undefined)
  const show = useRef<gsap.core.Timeline | null>(null)
  const under = useRef(-1)
  const character = useSyncExternalStore(never, () => mateFromCookies(document.cookie), () => DEFAULT_MATE)
  const canes = songCanes(steps)

  const perform = useCallback((opening: number) => {
    const svg = root.current?.querySelector('svg')
    stop.current()
    show.current?.progress(1).kill()
    stop.current = playHits(songHits(steps, ending), opening)
    if (svg && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) show.current = performSong(svg, character, steps, ending, opening)
  }, [steps, ending, character])

  // Uma vez, quando a cena entra. Uma resposta salva em segundo plano não recomeça a música.
  const started = useRef(false)
  useGSAP(() => {
    if (started.current || steps.length === 0) return
    started.current = true
    perform(OPENING)
  }, { scope: root })
  useGSAP(() => () => { stop.current(); show.current?.kill() }, { scope: root })

  function touch(event: PointerEvent<SVGSVGElement>) {
    if (event.type === 'pointermove' && event.pointerType === 'mouse' && event.buttons === 0) return
    const stage = event.currentTarget.getScreenCTM()
    if (!stage) return
    const x = (event.clientX - stage.e) / stage.a
    const reach = canes.length > 1 ? (canes[1].x - canes[0].x) / 2 : 20
    const index = canes.findIndex((cane) => Math.abs(cane.x - x) <= reach)
    if (index === under.current) return
    under.current = index
    if (index < 0 || (show.current?.isActive() ?? false)) return
    const { note } = steps[index]
    playHits([{ at: 0, freq: note === null ? 369.99 : melodyNote(note), force: 0.72, damp: note === null ? 0.5 : 0.04, breath: note === null ? 0 : 0.1, hold: 0.12, pan: index / Math.max(1, canes.length - 1) - 0.5 }])
    pluckCane(event.currentTarget, index)
  }
  const release = () => { under.current = -1 }

  if (steps.length === 0) return null
  const { width, height, ground, mate } = SONG_STAGE
  const gap = (canes.length > 1 ? canes[1].x - canes[0].x : 40) - canes[0].width
  return (
    <figure ref={root} className="k-song">
      <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false" data-figure={character}
        onPointerDown={touch} onPointerMove={touch} onPointerUp={release} onPointerCancel={release} onPointerLeave={release}>
        <g transform={`translate(${mate} ${ground - 93})`}><g data-p="figure" data-o="50 100">{CHARACTER_ART[character].art}</g></g>
        {canes.map((cane, index) => (
          <g key={index} transform={`translate(${cane.x} ${ground})`}><g data-s="cane"><CaneArt cane={cane} gap={gap} /></g></g>
        ))}
        <path className="k-song-ground" d={`M-600 ${height + 4}V${ground + 5}H-4C70 ${ground - 5} 150 ${ground - 1} 214 ${ground + 1}S306 ${ground - 6} ${width + 4} ${ground + 2}H${width + 600}V${height + 4}Z`} />
      </svg>
      <figcaption>
        <span>Cada bambu é uma frase sua. Passe o dedo e toque.</span>
        <button type="button" onClick={() => perform(0)} aria-label="Tocar a música da lição de novo"><Play size={16} aria-hidden="true" /></button>
      </figcaption>
    </figure>
  )
}
