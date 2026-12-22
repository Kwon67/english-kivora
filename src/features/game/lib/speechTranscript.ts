import { editDistance } from '@/features/cards/lib/meaning/editDistance'
import { normalizeSpeechPhrase } from './speech-scoring'

/**
 * Guarda TUDO o que foi ouvido numa mesma tentativa.
 *
 * O reconhecedor do iPhone às vezes joga fora o que já tinha escrito: depois de uma pausa curta ele recomeça o texto do
 * zero, no mesmo trecho, sem avisar (`isFinal` continua falso). Quem diz "good… bye" vê o texto virar só "bye". O mesmo
 * acontecia quando a escuta terminava e reabria sozinha: a sessão nova começava vazia e apagava a anterior.
 *
 * Aqui o pedaço que sumiria é guardado. Nada olha a frase esperada: só entra o que o reconhecedor de fato escreveu.
 */

type Slot = { lost: string; last: string; at: number }

/** Uma correção chega em décimos de segundo; um recomeço vem depois de uma pausa. */
const PAUSE_MS = 450
/** Depois de uma pausa destas, só um texto bem parecido ainda é correção do anterior. */
const LONG_PAUSE_MS = 900

const words = (text: string) => text.trim().split(/\s+/).filter(Boolean)
const keyOf = (word: string) => normalizeSpeechPhrase(word)
const compact = (text: string) => normalizeSpeechPhrase(text).replace(/ /g, '')
const same = (a: string[], b: string[]) => a.length === b.length && a.every((word, index) => word === b[index])

function indexOfRun(run: string[], list: string[]) {
  for (let start = 0; start + run.length <= list.length; start += 1) {
    if (same(run, list.slice(start, start + run.length))) return start
  }
  return -1
}

/** Junta dois pedaços ditos em sequência, sem repetir o que aparece nos dois. */
export function joinHeard(before: string, after: string): string {
  const a = words(before)
  const b = words(after)
  if (a.length === 0) return b.join(' ')
  if (b.length === 0) return a.join(' ')

  const keysA = a.map(keyOf)
  const keysB = b.map(keyOf)
  const wholeA = keysA.join('')

  const inside = indexOfRun(keysA, keysB)
  if (inside === 0 || (inside > 0 && a.length > 1)) return b.join(' ')
  // "good" e depois "goodbye": o segundo já contém o primeiro.
  if (wholeA.length >= 3 && (keysB.join('').startsWith(wholeA) || keysB.some((word) => word !== wholeA && word.endsWith(wholeA)))) {
    return b.join(' ')
  }
  const found = indexOfRun(keysB, keysA)
  if (found >= 0 && (b.length > 1 || found === a.length - 1)) return a.join(' ')

  for (let size = Math.min(a.length, b.length) - 1; size > 0; size -= 1) {
    if (same(keysA.slice(-size), keysB.slice(0, size))) return [...a, ...b.slice(size)].join(' ')
  }
  return [...a, ...b].join(' ')
}

/** O texto novo é uma continuação ou correção do anterior? */
function continues(previous: string, next: string, gapMs: number): boolean {
  const a = normalizeSpeechPhrase(previous).split(' ')
  const b = normalizeSpeechPhrase(next).split(' ')
  const shared = a.filter((word) => b.includes(word)).length
  if (shared / a.length > 0.5) return true

  const wholeA = compact(previous)
  const wholeB = compact(next)
  if (wholeA.length >= 3 && wholeB.includes(wholeA)) return true
  if (gapMs < LONG_PAUSE_MS && wholeB.length >= 3 && wholeA.startsWith(wholeB)) return true

  let closest = Infinity
  for (let length = Math.max(1, wholeA.length - 2); length <= wholeA.length + 2; length += 1) {
    const start = wholeB.slice(0, length)
    closest = Math.min(closest, editDistance(wholeA, start) / Math.max(wholeA.length, start.length))
  }
  return closest <= (gapMs >= LONG_PAUSE_MS ? 0.34 : 0.5)
}

function startedOver(previous: string, next: string, gapMs: number, isFinal: boolean): boolean {
  if (!compact(previous) || !compact(next) || continues(previous, next, gapMs)) return false

  const before = words(previous).length
  // Uma palavra só muda muito enquanto a pessoa ainda fala ("food", "good"): só a pausa separa os dois casos.
  if (before === 1) return !isFinal && gapMs >= PAUSE_MS
  return isFinal || gapMs >= PAUSE_MS || words(next).length < before
}

export type HeardPart = { text: string; isFinal: boolean }

export function createTranscriptKeeper() {
  let carried = ''
  let slots: Slot[] = []

  const full = () => slots.reduce((text, slot) => joinHeard(joinHeard(text, slot.lost), slot.last), carried)

  return {
    /** Recebe a lista inteira de trechos da sessão atual, como o navegador entrega a cada evento. */
    take(parts: HeardPart[], at: number): string {
      parts.forEach((part, index) => {
        const slot = (slots[index] ??= { lost: '', last: '', at })
        const text = part.text.trim()
        if (text && text !== slot.last && startedOver(slot.last, text, at - slot.at, part.isFinal)) {
          slot.lost = joinHeard(slot.lost, slot.last)
        }
        // O Safari fecha alguns trechos com texto vazio: o que já estava escrito continua valendo.
        if (text) slot.last = text
        slot.at = at
      })
      return full()
    },
    /** A escuta fechou e reabriu: a lista do navegador recomeça vazia, o que já foi dito não. */
    nextSession() {
      carried = full()
      slots = []
    },
    reset() {
      carried = ''
      slots = []
    },
  }
}
