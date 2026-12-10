import { describe, expect, it, vi } from 'vitest'
import { createReviewSaveQueue } from './reviewSaveQueue'

const deferred = () => {
  let resolve!: () => void, reject!: (error: unknown) => void
  const promise = new Promise<void>((ok, fail) => { resolve = ok; reject = fail })
  return { promise, resolve, reject }
}

describe('createReviewSaveQueue', () => {
  it('runs saves one after another in the order they were given', async () => {
    const order: string[] = []
    const first = deferred()
    const queue = createReviewSaveQueue()
    const a = queue.enqueue(async () => { order.push('a:start'); await first.promise; order.push('a:end') })
    const b = queue.enqueue(async () => { order.push('b') })
    await Promise.resolve()
    expect(order).toEqual(['a:start'])
    first.resolve()
    await Promise.all([a, b])
    expect(order).toEqual(['a:start', 'a:end', 'b'])
  })

  it('reports a failed save and keeps saving the next ones', async () => {
    const onError = vi.fn()
    const queue = createReviewSaveQueue({ onError })
    const failed = queue.enqueue(() => Promise.reject(new Error('rede')))
    const next = vi.fn(async () => undefined)
    const ok = queue.enqueue(next)
    expect(await failed).toBe(false)
    expect(await ok).toBe(true)
    expect(onError).toHaveBeenCalledTimes(1)
    expect(next).toHaveBeenCalledTimes(1)
  })

  it('counts saves still waiting and settles flush after all of them', async () => {
    const counts: number[] = []
    const gate = deferred()
    const queue = createReviewSaveQueue({ onChange: count => counts.push(count) })
    void queue.enqueue(() => gate.promise)
    void queue.enqueue(async () => undefined)
    expect(queue.pending()).toBe(2)
    gate.resolve()
    await queue.flush()
    expect(queue.pending()).toBe(0)
    expect(counts).toEqual([1, 2, 1, 0])
  })
})
