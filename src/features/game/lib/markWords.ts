import { normalizeSpeechPhrase, type SpeechWordAlignment } from './speech-scoring'

export type MarkedWord = { text: string; ok: boolean }

/**
 * Carries the scorer's word-by-word verdict back to the phrase as it is written. The scorer works on normalized words
 * ("I'm" is two of them, "7:00" is one), so each written word takes as many verdicts as it stands for. When the two
 * don't line up, nothing is marked: a wrong mark teaches worse than no mark.
 */
export function markWords(phrase: string, verdicts: SpeechWordAlignment[]): MarkedWord[] {
  const written = phrase.trim().split(/\s+/).filter(Boolean)
  const plain = written.map((text) => ({ text, ok: true }))
  let at = 0
  const marked = written.map((text) => {
    const parts = normalizeSpeechPhrase(text).split(' ').filter(Boolean)
    const own = verdicts.slice(at, at + parts.length)
    const fits = own.length === parts.length && own.every((verdict, i) => verdict.word === parts[i])
    at += parts.length
    return { text, ok: own.every((verdict) => verdict.isCorrect), fits }
  })
  if (at !== verdicts.length || marked.some((word) => !word.fits)) return plain
  return marked.map(({ text, ok }) => ({ text, ok }))
}
