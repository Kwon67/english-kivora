import CharacterAvatar from '@/features/profile/components/CharacterAvatar'
import CharacterLife from '@/features/profile/components/CharacterLife'
import type { KivoraCharacterId } from '@/features/profile/characters/characters'

/** The learner's character walking the steps with them: a word in English, then the point in Portuguese. */
export default function GuideNote({ character, word, children }: { character: KivoraCharacterId; word: string; children: string }) {
  return (
    <div className="kv-guide">
      <span data-ob-guide><CharacterLife key={character} className="kv-life" idle entrance="greet" entranceDelay={0.8}><CharacterAvatar character={character} /></CharacterLife></span>
      <p className="kv-guide-says"><strong lang="en">{word}</strong> {children}</p>
    </div>
  )
}
