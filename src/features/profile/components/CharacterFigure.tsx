import { CHARACTER_ART } from '@/features/profile/characters/characterArt'
import type { KivoraCharacterId } from '@/features/profile/characters/characters'

/** A character without its round frame, for scenes where it leans over an edge. The edge must clip it. */
export default function CharacterFigure({ character, className = '' }: { character: KivoraCharacterId; className?: string }) {
  return <svg className={`kv-figure ${className}`.trim()} viewBox="0 0 100 100" focusable="false" aria-hidden="true">{CHARACTER_ART[character].art}</svg>
}
