'use client'

import { gsap, useGSAP, SplitText } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import { cssEnter, easeOutCubic, easeOutExpo } from './cssEnter'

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

    media.add('(prefers-reduced-motion: no-preference)', () => {
      const fold = window.innerHeight * .88

      const cleanups: (() => void)[] = []

      // Headings: split once the fonts have their final metrics, so lines break where the reader will see them.
      // The rise itself is a CSS transition (see cssEnter), so it stays smooth on 120 Hz iPhones.
      const revealHeadings = () => {
        for (const heading of document.querySelectorAll<HTMLElement>('[data-reveal-lines]')) {
          if (heading.getBoundingClientRect().top <= fold) continue
          const split = SplitText.create(heading, { type: 'lines', mask: 'lines' })
          splits.push(split)
          cleanups.push(cssEnter(split.lines as HTMLElement[], {
            from: 'translate3d(0, 105%, 0) rotate(1.5deg)', origin: '0% 0%', duration: 1, ease: easeOutExpo, stagger: .09,
            trigger: heading, start: 'top 86%', onDone: () => split.revert(),
          }))
        }
      }
      let live = true
      document.fonts.ready.then(() => { if (live) revealHeadings() })

      const facts = document.querySelector<HTMLElement>('[data-facts]')
      if (facts && facts.getBoundingClientRect().top > fold) {
        cleanups.push(cssEnter(Array.from(facts.children) as HTMLElement[], {
          from: 'translate3d(0, 34px, 0)', opacity: 0, duration: .8, ease: easeOutCubic, stagger: .07,
          trigger: facts, start: 'top 84%',
        }))
      }

      // The closing window lifts onto the scene once, on a clock, so nothing large keeps moving under the scroll.
      const closing = document.querySelector<HTMLElement>('[data-final-window]')
      if (closing && closing.getBoundingClientRect().top > fold) {
        cleanups.push(cssEnter([closing], {
          from: 'translate3d(0, 90px, 0) scale(.9)', opacity: 0, duration: 1.3, ease: easeOutExpo,
          trigger: closing, start: 'top 88%',
        }))
      }

      return () => {
        live = false
        cleanups.forEach(cleanup => cleanup())
      }
    })

    // The footer name climbs with the scroll on mouse screens; touch screens get the same climb from CSS
    // scroll-driven animation, which follows a 120 Hz scroll where a JS scrub (60 Hz on iPhone Safari) can't.
    media.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', () => {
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
