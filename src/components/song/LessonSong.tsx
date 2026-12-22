'use client'

import './song.css'
import { useCallback, useRef, useSyncExternalStore, type PointerEvent } from 'react'
import { Play } from 'lucide-react'
import { BAMBOO, leafPath, ribPath, sagFor } from '@/lib/bambooLeaf'
import { gsap, useGSAP } from '@/lib/gsap'
import { DEFAULT_MATE, mateFromCookies } from '@/lib/mateCookie'
import { playHits } from '@/lib/sound/player'
import { melodyNote, songHits, type SongStep } from '@/lib/sound/score'
import { songCanes, SONG_STAGE, type Cane } from '@/lib/sound/song'
import { CHARACTER_ART } from '@/features/profile/characters/characterArt'
import { performSong, pluckCane } from './performance'

const never = () => () => undefined
/** O tempo da página chegar antes de a música começar. */
const OPENING = 0.4

function Leaf({ x, y, rot, len, tone, part }: { x: number; y: number; rot: number; len: number; tone: number; part: 'leaf' | 'bloom' }) {
  const sag = sagFor(rot)
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <g data-s={part}>
        <path d={leafPath(len, sag)} fill={BAMBOO.leaves[tone % 3]} />
        <path d={ribPath(len, sag)} fill="none" stroke={BAMBOO.rib} strokeWidth="1" strokeLinecap="round" opacity=".75" />
      </g>
    </g>
  )
}

/** Como cada topo floresce, em ângulo e tamanho. Não há dois vizinhos iguais: iguais, em V, pareciam orelhas. */
const CROWNS: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
  [[-52, 1.05], [-112, 0.62]],
  [[-24, 1]],
  [[-82, 1.1], [-34, 0.8], [-140, 0.7]],
  [[-150, 0.95], [-64, 0.6]],
  [[-68, 1.15]],
]

/** Um bambu cortado, em pé: dá para ver que é oco. Quem tropeçou e voltou cresce claro embaixo e verde dali para cima. */
function CaneArt({ cane, index }: { cane: Cane; index: number }) {
  const { width: w, height: h, kind, leafSide } = cane
  const low = kind === 'low'
  const joint = Math.round(h * 0.46)
  const lip = Math.max(1.6, w * 0.19)
  const fills = low ? [BAMBOO.pale, BAMBOO.paleShade, BAMBOO.paleNode] : [BAMBOO.culm, BAMBOO.shade, BAMBOO.node]
  // Side by side, thin canes would drown in leaves: only every other one keeps them.
  const leafy = !low && (w > 9 || index % 2 === 0)
  const len = 13 + w * 0.8
  return (
    <>
      <path d={`M${-w / 2} 12V${-h}H${w / 2}V12Z`} fill={fills[0]} />
      <path d={`M${-w / 2} 12V${-h}H${-w * 0.2}V12Z`} fill={fills[1]} />
      {!low && w > 7 ? <rect x={w * 0.2} y={-h + 8} width={Math.max(1.2, w * 0.1)} height={h - joint - 15} rx={w * 0.05} fill={BAMBOO.shine} /> : null}
      {kind === 'recovered' ? <><path d={`M${-w / 2} 12V${-joint}H${w / 2}V12Z`} fill={BAMBOO.pale} /><path d={`M${-w / 2} 12V${-joint}H${-w * 0.2}V12Z`} fill={BAMBOO.paleShade} /></> : null}
      {low ? null : <rect x={-w / 2 - 1.2} y={-joint - 1.7} width={w + 2.4} height="3.4" rx="1.7" fill={fills[2]} />}
      <ellipse cy={-h} rx={w / 2} ry={lip} fill={low ? BAMBOO.pale : BAMBOO.shine} />
      <ellipse cy={-h + lip * 0.1} rx={w / 2 - w * 0.13} ry={lip * 0.66} fill={fills[2]} />
      {leafy && index % 2 === 0 ? <Leaf part="leaf" x={(leafSide * w) / 2} y={index % 4 === 0 ? -joint - 2 : -Math.round(h * 0.6)} rot={leafSide > 0 ? -38 : 218} len={len} tone={index} /> : null}
      {leafy ? CROWNS[index % CROWNS.length].map(([rot, size], leaf) => (
        <Leaf key={leaf} part="bloom" x={leafSide * w * 0.28 * Math.sign(90 + rot)} y={-h} rot={leafSide > 0 ? rot : 180 - rot} len={len * size} tone={index + leaf + 1} />
      )) : null}
    </>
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
  return (
    <figure ref={root} className="k-song">
      <svg viewBox={`0 0 ${width} ${height}`} aria-hidden="true" focusable="false" data-figure={character}
        onPointerDown={touch} onPointerMove={touch} onPointerUp={release} onPointerCancel={release} onPointerLeave={release}>
        <g transform={`translate(${mate} ${ground - 93})`}><g data-p="figure" data-o="50 100">{CHARACTER_ART[character].art}</g></g>
        {canes.map((cane, index) => (
          <g key={index} transform={`translate(${cane.x} ${ground})`}><g data-s="cane"><CaneArt cane={cane} index={index} /></g></g>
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
