import type { CSSProperties } from 'react'

/**
 * Staggered entrances for any list of siblings. Spread the result on the container:
 *
 *   <ul {...stagger()}>…</ul>                                   // children rise one after another when mounted
 *   <div {...stagger({ variant: 'pop', delay: 180 })}>…</div>   // chips and tiles land with a little spring
 *   <ol {...stagger({ mode: 'view' })}>…</ol>                   // long lists cascade as they scroll into view
 *
 * mount is CSS only (src/app/stagger.css); view runs through gmMotion under WorkspaceMotion, so it only works inside
 * the signed-in layouts. Both respect prefers-reduced-motion and move only transform and opacity. Do not put it on a
 * container whose children already have their own entrance animation.
 */
export type StaggerVariant = 'rise' | 'pop' | 'slide'

export type StaggerOptions = {
  /** mount: when the container is inserted or shown. view: as each child scrolls into view. */
  mode?: 'mount' | 'view'
  variant?: StaggerVariant
  /** Gap between two children, in ms. Keep it within 40-90. */
  step?: number
  /** Wait before the first child, in ms. Use it to land after the section's own entrance. */
  delay?: number
  /** Children after this index share the last delay, so long lists never keep the user waiting. */
  max?: number
  /** Duration of each child's entrance, in ms. */
  duration?: number
}

export type StaggerAttributes = {
  'data-stagger': 'mount' | 'view'
  'data-stagger-variant'?: StaggerVariant
  style?: CSSProperties
}

export function stagger({ mode = 'mount', variant = 'rise', step, delay, max, duration }: StaggerOptions = {}): StaggerAttributes {
  const style: Record<string, string | number> = {}
  if (step !== undefined) style['--stagger-step'] = `${step}ms`
  if (delay !== undefined) style['--stagger-delay'] = `${delay}ms`
  if (max !== undefined) style['--stagger-max'] = max
  if (duration !== undefined) style['--stagger-duration'] = `${duration}ms`
  return {
    'data-stagger': mode,
    ...(variant === 'rise' ? {} : { 'data-stagger-variant': variant }),
    ...(Object.keys(style).length ? { style: style as CSSProperties } : {}),
  }
}

/** Delay of a child in a view-mode cascade; mirrors the CSS for mount mode. */
export function staggerDelay(container: Element | null, index: number) {
  const read = (name: string, fallback: number) => {
    const value = container ? Number.parseFloat(getComputedStyle(container).getPropertyValue(name)) : Number.NaN
    return Number.isFinite(value) ? value : fallback
  }
  return read('--stagger-delay', 0) + Math.min(index, read('--stagger-max', 8)) * read('--stagger-step', 50)
}
