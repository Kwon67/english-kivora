import { describe, expect, it } from 'vitest'
import { recordReturn, returnBuckets } from './returnBuckets'

const at = (cardId: string, minutes: number) => ({ cardId, phrase: cardId, minutes })

describe('returnBuckets', () => {
  it('puts each phrase where it comes back', () => {
    const buckets = returnBuckets([at('a', 10), at('b', 1440), at('c', 4 * 1440), at('d', 7 * 1440), at('e', 30 * 1440)])
    expect(buckets.map((bucket) => bucket.phrases)).toEqual([['a'], ['b'], ['c', 'd'], ['e']])
  })

  it('keeps only the newest answer of a card', () => {
    const returns = recordReturn(recordReturn([], at('a', 1)), at('a', 1440))
    expect(returns).toEqual([at('a', 1440)])
  })
})
