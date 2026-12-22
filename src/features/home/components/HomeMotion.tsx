'use client'

import { useRef, type ReactNode } from 'react'
import { finishFocusedMotion } from '@/components/motion/finishFocusedMotion'
import { gsap, ScrollTrigger, SplitText, useGSAP } from '@/lib/gsap'

const INTEGER = /^(\d{1,3}(?:\.\d{3})+|\d+)$/

/** Counts a plain number in the element's first text node up from zero, and puts it back if the page leaves early. */
function countUp(element: Element, timeline: gsap.core.Timeline, at: number | string, restores: Array<() => void>) {
  const node = [...element.childNodes].find(child => child.nodeType === Node.TEXT_NODE && child.nodeValue?.trim())
  const text = node?.nodeValue?.trim() ?? ''
  if (!node || !INTEGER.test(text)) return
  const target = Number(text.replace(/\./g, ''))
  if (!Number.isFinite(target) || target === 0) return
  const original = node.nodeValue as string
  const counter = { value: 0 }
  restores.push(() => { node.nodeValue = original })
  timeline.to(counter, {
    value: target,
    duration: Math.min(1.2, 0.55 + target * 0.006),
    ease: 'power3.out',
    onStart: () => { node.nodeValue = '0' },
    onUpdate: () => { node.nodeValue = Math.round(counter.value).toLocaleString('pt-BR') },
    onComplete: () => { node.nodeValue = original },
  }, at)
}

/**
 * The home's entrance, told once from top to bottom with GSAP: the greeting's words rise out of a mask while the day's
 * hill comes up under them (DayScene tells that part itself), then every block below arrives as it scrolls into view
 * (ScrollTrigger): the week's shoots grow day by day and open their leaves, and the calendar's squares cascade week by
 * week when it is opened. Only transform and opacity move. Under prefers-reduced-motion nothing moves and the page is
 * simply there.
 */
export default function HomeMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)

  useGSAP((_, contextSafe) => {
    const element = root.current
    if (!element) return
    const media = gsap.matchMedia()
    const restores: Array<() => void> = []

    media.add({ motion: '(prefers-reduced-motion: no-preference)', compact: '(max-width: 47.99rem)' }, ({ conditions }) => {
      if (!conditions?.motion) return
      const compact = Boolean(conditions.compact)
      const q = gsap.utils.selector(element)
      const intro = gsap.timeline({ defaults: { ease: 'expo.out', duration: 0.9 } })
      // The page can be on screen before its script (home.css shows it after a moment). What was seen already stays put.
      const shown = [...q('.kh-hero > .gm-display')].some(title => getComputedStyle(title).opacity === '1')

      const [eyebrow] = q('.kh-hero > .gm-eyebrow')
      const [title] = q('.kh-hero > .gm-display')
      const [summary] = q('.kh-hero > .kh-summary')
      const [mate] = q('.kh-hero > .kh-mate')
      if (eyebrow && !shown) intro.from(eyebrow, { y: 12, opacity: 0, duration: 0.6 }, 0)
      if (title && !shown) {
        const split = SplitText.create(title, { type: 'words', mask: 'words' })
        intro.set(title, { opacity: 1 }, 0)
          .from(split.words, { yPercent: 110, duration: 1, stagger: 0.07, onComplete: () => split.revert() }, 0.05)
      }
      if (summary && !shown) intro.from(summary, { y: 14, opacity: 0, duration: 0.8 }, 0.35)

      // The character's frame lands; the character comes up inside it by itself (HomeCompanion).
      if (mate && !shown) intro.from(mate, { scale: 0.7, opacity: 0, transformOrigin: '70% 100%', duration: 0.9, ease: 'back.out(1.5)', clearProps: 'transform,opacity' }, 0.12)

      // Everything below the fold waits for the scroll. Blocks already on screen play right after the intro.
      q('[data-kh-block]').forEach((block, index) => {
        if (shown && block.getBoundingClientRect().top < innerHeight) return
        const reveal = gsap.timeline({
          defaults: { ease: 'expo.out' },
          scrollTrigger: { trigger: block, start: 'top 92%', once: true },
          delay: block.getBoundingClientRect().top < innerHeight ? 0.75 + index * 0.08 : 0,
        })
        reveal.from(block, { y: compact ? 22 : 32, opacity: 0, duration: 0.9, clearProps: 'transform,opacity' }, 0)
        const marks = block.querySelectorAll('.k-title')
        if (marks.length) reveal.fromTo(marks, { '--k-mark': 0 }, { '--k-mark': 1, duration: 0.8, clearProps: '--k-mark' }, 0.35)
        // The week grows: each shoot pushes up on its own day, then opens its leaves.
        const shoots = block.querySelectorAll('.kw-stalk')
        reveal.from(shoots, { scaleY: 0, duration: 1.1, ease: 'elastic.out(1, 0.62)', stagger: 0.075 }, 0.2)
          .from(block.querySelectorAll('.kw-leaf'), { scale: 0, rotation: (_index: number, leaf: SVGElement) => leaf.dataset.side === 'left' ? 24 : leaf.dataset.side ? -24 : 0, svgOrigin: '0 0', duration: 0.8, ease: 'back.out(2.2)', stagger: 0.05, clearProps: 'all' }, 0.55)
          .from(block.querySelectorAll('.kw-count'), { y: 8, opacity: 0, duration: 0.4, stagger: 0.075, clearProps: 'transform,opacity' }, 0.6)
          .from(block.querySelectorAll('.kw-seed'), { scale: 0, duration: 0.5, ease: 'back.out(2)', stagger: 0.05, clearProps: 'transform' }, 0.3)
        block.querySelectorAll('.kw-count').forEach((count, day) => countUp(count, reveal, 0.6 + day * 0.075, restores))
        reveal.from(block.querySelectorAll('.kw-ten-leaf'), { scale: 0, rotation: -60, transformOrigin: '8% 70%', duration: 0.6, ease: 'back.out(2)', stagger: 0.045, clearProps: 'transform' }, 0.3)
      })

      // The calendar stays folded. Opening it lays the twelve weeks down from left to right.
      const fold = element.querySelector<HTMLDetailsElement>('.kh-fold')
      const opened = contextSafe?.(() => {
        if (!fold?.open) return
        gsap.from(fold.querySelectorAll('.kh-fold-body > *'), { y: 12, opacity: 0, duration: 0.5, ease: 'expo.out', stagger: 0.06, clearProps: 'transform,opacity' })
        gsap.from(fold.querySelectorAll('.kh-cell'), {
          scale: 0.3, opacity: 0, duration: 0.5, ease: 'back.out(2)', clearProps: 'transform,opacity',
          stagger: (_index: number, cell: Element) => 0.08 + Number((cell as HTMLElement).style.getPropertyValue('--kh-c') || 0) * 0.035,
        })
      })
      if (fold && opened) fold.addEventListener('toggle', opened)

      element.dataset.khMotion = 'on'
      return () => {
        if (fold && opened) fold.removeEventListener('toggle', opened)
        restores.splice(0).forEach(restore => restore())
      }
    })

    // Reduced motion, or nothing to animate: show the page as it is.
    element.dataset.khMotion ??= 'still'
    ScrollTrigger.refresh()
    return () => media.revert()
  }, { scope: root })

  return (
    <div ref={root} className="gm kh" data-granola="home" data-own-motion onFocusCapture={finishFocusedMotion}>
      {children}
    </div>
  )
}
