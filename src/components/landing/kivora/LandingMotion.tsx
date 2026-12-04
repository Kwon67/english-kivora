'use client'

import { gsap, useGSAP, SplitText } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'

/**
 * Page-wide flourishes that only need transforms and opacity: headings that
 * rise line by line, the facts that settle in, buttons that lean toward the
 * pointer and the footer name that climbs out of the floor.
 */
export default function LandingMotion() {
  const lite = useLandingLite()

  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()
    const splits: SplitText[] = []

    media.add('(prefers-reduced-motion: no-preference)', context => {
      const fold = window.innerHeight * .88

      // Headings: split once the fonts have their final metrics, so lines break where the reader will see them.
      const revealHeadings = context.add(() => {
        for (const heading of document.querySelectorAll<HTMLElement>('[data-reveal-lines]')) {
          if (heading.getBoundingClientRect().top <= fold) continue
          const split = SplitText.create(heading, { type: 'lines', mask: 'lines' })
          splits.push(split)
          gsap.from(split.lines, {
            yPercent: 105, rotate: 1.5, duration: 1, stagger: .09, ease: 'expo.out',
            transformOrigin: '0% 0%',
            scrollTrigger: { trigger: heading, start: 'top 86%', once: true },
            onComplete: () => split.revert(),
          })
        }
      }) as unknown as () => void
      document.fonts.ready.then(() => revealHeadings())

      const facts = document.querySelector<HTMLElement>('[data-facts]')
      if (facts && facts.getBoundingClientRect().top > fold) {
        gsap.from(facts.children, {
          y: 34, opacity: 0, duration: .8, stagger: .07, ease: 'power3.out', clearProps: 'transform,opacity',
          scrollTrigger: { trigger: facts, start: 'top 84%', once: true },
        })
      }

      // The closing window lifts onto the scene once, on a clock, so nothing large keeps moving under the scroll.
      const closing = document.querySelector<HTMLElement>('[data-final-window]')
      if (closing && closing.getBoundingClientRect().top > fold) {
        gsap.from(closing, {
          y: 90, scale: .9, opacity: 0, duration: 1.3, ease: 'expo.out', force3D: true, clearProps: 'transform,opacity',
          scrollTrigger: { trigger: closing, start: 'top 88%', once: true },
        })
      }

      const giant = document.querySelector<HTMLElement>('[data-footer-giant]')
      if (giant) {
        gsap.fromTo(giant.children, { yPercent: 70 }, {
          yPercent: 0, ease: 'none', stagger: .08,
          scrollTrigger: { trigger: giant.closest('footer'), start: 'top 75%', end: 'bottom bottom', scrub: .6 },
        })
      }
    })

    // Buttons lean toward a mouse pointer; touch screens keep the plain press.
    media.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', () => {
      const cleanups: (() => void)[] = []
      for (const button of document.querySelectorAll<HTMLElement>('[data-magnetic]')) {
        const toX = gsap.quickTo(button, 'x', { duration: .5, ease: 'power3.out' })
        const toY = gsap.quickTo(button, 'y', { duration: .5, ease: 'power3.out' })
        const move = (event: PointerEvent) => {
          const box = button.getBoundingClientRect()
          toX((event.clientX - box.left - box.width / 2) * .22)
          toY((event.clientY - box.top - box.height / 2) * .3)
        }
        const leave = () => { toX(0); toY(0) }
        button.addEventListener('pointermove', move)
        button.addEventListener('pointerleave', leave)
        cleanups.push(() => {
          button.removeEventListener('pointermove', move)
          button.removeEventListener('pointerleave', leave)
          gsap.set(button, { clearProps: 'transform' })
        })
      }
      return () => cleanups.forEach(cleanup => cleanup())
    })

    return () => {
      media.revert()
      splits.forEach(split => split.revert())
    }
  }, { dependencies: [lite], revertOnUpdate: true })

  return null
}
