import { matchEnglishAnswer } from '@/features/game/lib/englishAnswerMatching'
import { normalizeSpeechPhrase } from '@/features/game/lib/speech-scoring'
import { sameEnglishMeaning } from './englishMeaning'
import { comparePortuguese } from './portugueseMeaning'
import { stripAccents } from './portugueseParse'

/**
 * Para montar alternativas: uma opção que diz o mesmo que a certa não pode entrar como errada.
 */
const tokens = (value: string) => new Set(stripAccents(value).toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 2))

/** Frases sem quase nada em comum não precisam da comparação completa, e a tela abre na hora. */
function looksClose(left: string, right: string) {
  const [one, two] = [tokens(left), tokens(right)]
  if (!one.size || !two.size) return true
  const shared = [...one].filter((word) => two.has(word)).length
  return shared / Math.min(one.size, two.size) >= 0.5
}

const known = new Map<string, boolean>()
function remember(key: string, answer: () => boolean) {
  const found = known.get(key)
  if (found !== undefined) return found
  if (known.size > 2000) known.clear()
  const result = answer()
  known.set(key, result)
  return result
}

export const samePhrase = (left: string, right: string) => normalizeSpeechPhrase(left) === normalizeSpeechPhrase(right)

export function saysTheSameInPortuguese(option: string, correct: string, english: string): boolean {
  if (!looksClose(option, correct)) return false
  return remember(`pt|${english}|${correct}|${option}`, () => comparePortuguese(option, correct, english).kind !== 'different')
}

export function saysTheSameInEnglish(option: string, correct: string, portuguese: string): boolean {
  return remember(`en|${portuguese}|${correct}|${option}`, () => matchEnglishAnswer(option, correct) === 'exact' || sameEnglishMeaning(option, correct, portuguese))
}
