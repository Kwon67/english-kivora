import { isMastered, type DayLog } from './dayLog'
import type { RoundKind } from './round'
import { nextKind } from './session'
import type { ContinuousOffer, ContinuousPhrase } from './types'

export const KIND_LABEL: Record<RoundKind, string> = { licao: 'Lição nova', reforco: 'Reforço', desafio: 'Desafio', fala: 'Fala' }

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`
export const phraseCount = (count: number) => plural(count, 'frase', 'frases')

/** O que o botão Continuar abre. */
export function describeNext(offer: ContinuousOffer, day: DayLog, pool: ContinuousPhrase[]): string {
  const kind = nextKind(offer, day, pool.length)
  if (kind === 'desafio') return 'A seguir: um desafio com o que escapou, agora sem ajuda.'
  if (kind === 'licao' && offer.lesson) return offer.lesson.started || pool.some((phrase) => phrase.packId === offer.lesson?.packId)
    ? `A seguir: mais frases de “${offer.lesson.name}”.` : `A seguir: uma lição nova, “${offer.lesson.name}”.`
  if (pool.length > 0 && pool.every((phrase) => isMastered(day, phrase.id))) return 'Você já dominou tudo que abriu hoje. Dá pra seguir ou guardar energia pra amanhã.'
  return 'A seguir: as mesmas frases, de um jeito mais difícil.'
}

/** Por que há ou não há lição nova hoje, sem número de limite na cara de ninguém. */
export function describeLesson(offer: ContinuousOffer): { title: string; meta: string } {
  const { lesson, limit } = offer
  if (lesson) return { title: lesson.name, meta: lesson.started ? `Lição que você começou hoje. ${lesson.fresh.length === 1 ? 'Falta' : 'Faltam'} ${phraseCount(lesson.fresh.length)}.` : `Lição nova, com ${phraseCount(lesson.fresh.length)}.` }
  if (limit.closed === 'level-done') return { title: 'Lições do nível', meta: 'Você já fez todas. A prova abre o próximo nível.' }
  if (limit.closed === 'limit') return { title: 'Lições novas', meta: `Você já adiantou ${plural(limit.doneToday, 'lição', 'lições')} hoje. Amanhã tem mais.` }
  if (limit.closed === 'full') return { title: 'Lições novas', meta: 'Muita frase volta amanhã. Hoje é dia de firmar o que você já viu.' }
  return { title: 'Lições novas', meta: 'Sua próxima lição está sendo preparada. Enquanto isso, dá pra treinar.' }
}
