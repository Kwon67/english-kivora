import CharacterAvatar from '@/features/profile/components/CharacterAvatar'
import type { KivoraCharacterId } from '@/features/profile/characters/characters'

/** The learner's character walking the steps with them: a word in English, then the point in Portuguese. */
export default function GuideNote({ character, word, children }: { character: KivoraCharacterId; word: string; children: string }) {
  return (
    <div className="kv-guide">
      <span data-ob-guide><CharacterAvatar character={character} /></span>
      <p className="kv-guide-says"><strong lang="en">{word}</strong> {children}</p>
    </div>
  )
}
