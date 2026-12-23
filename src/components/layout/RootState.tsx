'use client'

import { useLayoutEffect, useRef } from 'react'
import { useServerInsertedHTML } from 'next/navigation'

export type RootStateName = 'landing' | 'menu' | 'workspace' | 'nav' | 'focus' | 'playing' | 'room'

const holders = new Map<string, string[]>()

/**
 * Writes `data-root-<name>` on <html> while it is mounted, so CSS can ask what page this is without `html:has(...)`.
 *
 * A `:has()` on html or body makes the browser restyle the entire page each time any element is added anywhere. On the
 * landing that was about 60 ms per heading split into lines: two to three seconds with the page frozen right as its
 * animations were due to start, in every browser. An attribute costs nothing.
 *
 * The server sends the attribute ahead of the markup that needs it, so the first paint is already right.
 */
export default function RootState({ name, value = '' }: { name: RootStateName; value?: string }) {
  const attribute = `data-root-${name}`

  // The callback runs once per streamed chunk; the first is enough.
  const sent = useRef(false)
  useServerInsertedHTML(() => {
    if (sent.current) return null
    sent.current = true
    return <script dangerouslySetInnerHTML={{ __html: `document.documentElement.setAttribute(${JSON.stringify(attribute)},${JSON.stringify(value)})` }} />
  })

  useLayoutEffect(() => {
    const html = document.documentElement
    // Two pages can overlap for a moment while one replaces the other: the attribute leaves with the last of them.
    const values = holders.get(attribute) ?? []
    holders.set(attribute, values)
    values.push(value)
    html.setAttribute(attribute, value)
    return () => {
      values.splice(values.indexOf(value), 1)
      const next = values.at(-1)
      if (next === undefined) html.removeAttribute(attribute)
      else html.setAttribute(attribute, next)
    }
  }, [attribute, value])

  return null
}
