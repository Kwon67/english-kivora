import { CHARACTER_ART } from '@/features/profile/characters/characterArt'
import type { KivoraCharacterId } from '@/features/profile/characters/characters'

/** A Kivora character in its round frame. Decorative: the text beside it names the learner or the character. */
export default function CharacterAvatar({ character, className = '' }: { character: KivoraCharacterId; className?: string }) {
  const { background, art } = CHARACTER_ART[character]
  return (
    <span className={`kv-avatar ${className}`.trim()} style={{ backgroundColor: background }} aria-hidden="true">
      <svg viewBox="0 0 100 100" focusable="false" data-figure={character}><g data-p="figure" data-o="50 100">{art}</g></svg>
    </span>
  )
}
