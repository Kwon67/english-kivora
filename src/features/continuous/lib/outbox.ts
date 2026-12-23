import type { ContinuousSave } from './types'

/** O que ainda não chegou no servidor. Fica no aparelho até a confirmação, pra nada se perder se a internet cair. */
export const EMPTY_SAVE: ContinuousSave = { met: [], missed: [], mastered: [], recalled: [] }

const join = (a: string[], b: string[]) => [...new Set([...a, ...b])]

export function mergeSaves(a: ContinuousSave, b: ContinuousSave): ContinuousSave {
  const missed = join(a.missed, b.missed)
  return {
    met: join(a.met, b.met),
    missed,
    mastered: join(a.mastered, b.mastered),
    // Escapou uma vez na rodada: pra Revisão vale o erro, nunca os dois.
    recalled: join(a.recalled, b.recalled).filter((id) => !missed.includes(id)),
    lessonPackId: b.lessonPackId ?? a.lessonPackId,
  }
}

export const isEmptySave = (save: ContinuousSave) => save.met.length + save.missed.length + save.mastered.length + save.recalled.length === 0

const KEY = 'kivora:continuo-salvar'
type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export function readOutbox(store: Store | null, userId: string): ContinuousSave {
  try {
    const saved = JSON.parse(store?.getItem(`${KEY}:${userId}`) ?? 'null') as ContinuousSave | null
    if (saved && Array.isArray(saved.met) && Array.isArray(saved.missed)) return mergeSaves(EMPTY_SAVE, { ...EMPTY_SAVE, ...saved })
  } catch { /* Sem memória local, só vale o que está na tela. */ }
  return EMPTY_SAVE
}

export function writeOutbox(store: Store | null, userId: string, save: ContinuousSave) {
  try {
    if (isEmptySave(save)) store?.removeItem(`${KEY}:${userId}`)
    else store?.setItem(`${KEY}:${userId}`, JSON.stringify(save))
  } catch { /* idem */ }
}
