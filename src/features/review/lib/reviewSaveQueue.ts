/**
 * Saves review answers one after another in the background, so the student moves to the next
 * card at once while each answer still reaches the server in the order it was given. The order
 * matters: a card that comes back in the same session is saved with the count from its previous
 * answer, so that save must land first.
 */
export type ReviewSaveQueue = {
  /** Adds a save to the line. Resolves when that save settles, never rejects. */
  enqueue: (save: () => Promise<unknown>) => Promise<boolean>
  /** Resolves once every save given so far has settled. */
  flush: () => Promise<void>
  pending: () => number
}

export function createReviewSaveQueue(handlers: { onChange?: (pending: number) => void; onError?: (error: unknown) => void } = {}): ReviewSaveQueue {
  let tail: Promise<unknown> = Promise.resolve()
  let count = 0
  const change = () => handlers.onChange?.(count)
  return {
    enqueue(save) {
      count += 1
      change()
      const run = tail.then(save).then(() => true, (error: unknown) => {
        handlers.onError?.(error)
        return false
      }).finally(() => {
        count -= 1
        change()
      })
      tail = run
      return run
    },
    flush: () => tail.then(() => undefined),
    pending: () => count,
  }
}
