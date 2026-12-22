import { MINUTES_PER_DAY } from './learningSteps'

export type ReviewReturn = { cardId: string; phrase: string; minutes: number }
export type ReturnBucket = { key: 'today' | 'tomorrow' | 'week' | 'later'; label: string; phrases: string[] }

/** Where the phrases just answered land next: today, tomorrow, within a week or further away. */
export function returnBuckets(returns: ReviewReturn[]): ReturnBucket[] {
  const buckets: ReturnBucket[] = [
    { key: 'today', label: 'Hoje', phrases: [] },
    { key: 'tomorrow', label: 'Amanhã', phrases: [] },
    { key: 'week', label: 'Em até 7 dias', phrases: [] },
    { key: 'later', label: 'Mais adiante', phrases: [] },
  ]
  for (const item of returns) {
    const days = Math.round(item.minutes / MINUTES_PER_DAY)
    const at = item.minutes < MINUTES_PER_DAY ? 0 : days <= 1 ? 1 : days <= 7 ? 2 : 3
    buckets[at].phrases.push(item.phrase)
  }
  return buckets
}

/** The last answer to a card is the one that counts: a phrase seen twice keeps only its newest return. */
export function recordReturn(returns: ReviewReturn[], next: ReviewReturn): ReviewReturn[] {
  return [...returns.filter((item) => item.cardId !== next.cardId), next]
}
