import type { gsap } from '@/lib/gsap'
import { countIn } from '@/components/scenes/useScene'

/**
 * Every GSAP scene of the admin, in one place, so all its screens move at the same pace and with the same curves.
 *
 * Who animates what (one owner per element):
 *   Titles, header lines          CSS, src/app/refined-motion.css (Display)
 *   Rows, meters, plain figures   WAAPI, src/components/motion/gmMotion.ts
 *   Tabs, filters, switches       WAAPI, src/lib/elastic.ts
 *   What is drawn below           GSAP, here, played by AdminScene when it scrolls into view
 *
 * Only transform and opacity move. Under prefers-reduced-motion nothing runs and the page is simply there.
 */
export const PACE = { small: 0.4, part: 0.7, whole: 0.95 } as const
export const GAP = { tight: 0.045, loose: 0.075 } as const
export const CURVE = { arrive: 'expo.out', spring: 'back.out(2)', grow: 'elastic.out(1, 0.62)' } as const

type Scene = (timeline: gsap.core.Timeline, select: gsap.utils.SelectorFunc) => void

/** The opening strip: the figure rises counting, the words follow and its leaves open one by one. */
const band: Scene = (timeline, select) => {
  const [figure] = select('.ka-count') as HTMLElement[]
  countIn(timeline, figure, Number(figure?.textContent), 0.1)
  timeline
    .from(select('.kr-figure'), { yPercent: 28, opacity: 0, duration: PACE.whole, ease: CURVE.arrive, clearProps: 'transform,opacity' }, 0)
    .from(select('.kr-head .k-title, .kr-head .k-line'), { y: 18, opacity: 0, duration: PACE.part, ease: CURVE.arrive, stagger: GAP.loose, clearProps: 'transform,opacity' }, 0.12)
    .from(select('.kw-ten-leaf'), { scale: 0, rotation: -60, transformOrigin: '8% 70%', duration: PACE.part, ease: CURVE.spring, stagger: GAP.tight, clearProps: 'transform' }, 0.25)
    .from(select('.gm-actions > *'), { y: 14, opacity: 0, duration: PACE.part, ease: CURVE.arrive, stagger: GAP.loose, clearProps: 'transform,opacity' }, 0.4)
}

/** Seven days, seven shoots: each one grows on its day, then opens its leaves. */
const week: Scene = (timeline, select) => {
  timeline
    .from(select('.kw-stalk'), { scaleY: 0, duration: 1.1, ease: CURVE.grow, stagger: GAP.loose, clearProps: 'transform' }, 0)
    .from(select('.kw-leaf'), {
      scale: 0, rotation: (_index: number, leaf: SVGElement) => leaf.dataset.side === 'left' ? 24 : leaf.dataset.side ? -24 : 0,
      svgOrigin: '0 0', duration: PACE.part, ease: CURVE.spring, stagger: GAP.tight, clearProps: 'all',
    }, 0.35)
    .from(select('.kw-count'), { y: 8, opacity: 0, duration: PACE.small, stagger: GAP.loose, clearProps: 'transform,opacity' }, 0.4)
    .from(select('.kw-seed'), { scale: 0, duration: PACE.small, ease: CURVE.spring, stagger: GAP.tight, clearProps: 'transform' }, 0.1)
}

/** Ten leaves per line of a list, line after line. */
const leaves: Scene = (timeline, select) => {
  select('.kw-ten').forEach((line: Element, index: number) => {
    timeline.from(line.querySelectorAll('.kw-ten-leaf'), {
      scale: 0, rotation: -60, transformOrigin: '8% 70%', duration: PACE.part, ease: CURVE.spring, stagger: 0.03, clearProps: 'transform',
    }, Math.min(index, 8) * GAP.loose)
  })
}

/** A lime panel lands whole and what it holds arrives in order. */
const panel: Scene = (timeline, select) => {
  timeline.from(select('[data-part]'), { y: 18, opacity: 0, duration: PACE.part, ease: CURVE.arrive, stagger: GAP.loose, clearProps: 'transform,opacity' }, 0.1)
}

export const SCENES = { band, week, leaves, panel } as const
export type AdminSceneName = keyof typeof SCENES
