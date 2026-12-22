import './waiting.css'
import { useId } from 'react'
import type { KivoraCharacterId } from '@/features/profile/characters/characters'
import { CHARACTER_ART } from '@/features/profile/characters/characterArt'
import Hourglass from './Hourglass'

/** Middle and half width of each body, so its base can be rounded at the exact edge. The octopus stands on its arms. */
const BASE: Record<KivoraCharacterId, [middle: number, half: number] | null> = {
  panda: [50, 30], capivara: [50, 32], tucano: [46, 32], raposa: [50, 30], axolote: [50, 26], gato: [50, 29],
  sapo: [50, 32], pinguim: [50, 31], lhama: [50, 28], polvo: null, onca: [50, 30], preguica: [50, 32],
}

/** Everything above the base, then the body's own sides closed by two round corners. */
function standing([middle, half]: [number, number]) {
  const l = middle - half, r = middle + half
  return `M-60 -80H160V98H${r}V101C${r} 112 ${r - 5} 117 ${r - 16} 117H${l + 16}C${l + 5} 117 ${l} 112 ${l} 101V98H-60Z`
}

/**
 * The learner's character under an hourglass, looking up and wondering how long. One drawing, so the animal, the glass
 * and the question share one axis at any size. All of it is markup and CSS: it moves before any script arrives.
 */
export default function WaitingScene({ character }: { character: KivoraCharacterId }) {
  const id = useId()
  const base = BASE[character]
  return (
    <svg className="k-wait" viewBox="0 1.4 120 188" data-mate={character} focusable="false" aria-hidden="true">
      {base && <defs><clipPath id={id}><path d={standing(base)} /></clipPath></defs>}
      <g transform="translate(60 33)"><Hourglass /></g>
      <g transform="translate(100 66)">
        <g className="k-ask">
          <path d="M-4.4 -9.4C-4.2 -12.2 -2.2 -13.8 .2 -13.8C2.8 -13.8 4.8 -12 4.8 -9.6C4.8 -6.2 .2 -6 .2 -2.2" />
          <path d="M.2 2.6V2.61" />
        </g>
      </g>
      <g transform="translate(10 67)" clipPath={base ? `url(#${id})` : undefined}>
        <g className="k-mate">{CHARACTER_ART[character].art}</g>
      </g>
    </svg>
  )
}
