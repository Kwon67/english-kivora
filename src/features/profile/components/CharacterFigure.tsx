import { CHARACTER_ART } from '@/features/profile/characters/characterArt'
import type { KivoraCharacterId } from '@/features/profile/characters/characters'

/** A character without its round frame, for scenes where it leans over an edge. It is cut at the bottom of its box. */
export default function CharacterFigure({ character, className = '' }: { character: KivoraCharacterId; className?: string }) {
  return (
    <svg className={`kv-figure ${className}`.trim()} viewBox="0 0 100 100" focusable="false" aria-hidden="true" data-figure={character}>
      <g data-p="figure" data-o="50 100">{CHARACTER_ART[character].art}</g>
    </svg>
  )
}
