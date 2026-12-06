'use client'

import { useEffect } from 'react'
import { gsap, useGSAP, ScrollTrigger, SplitText } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import { cssEnter, easeOutCubic, easeOutExpo, holdEnter } from './cssEnter'
import styles from './KivoraLanding.module.css'

/**
 * Page-wide flourishes that only need transforms and opacity: headings that
 * rise line by line, the facts that settle in, buttons that lean toward the
 * pointer and the footer name that climbs out of the floor.
 */
export default function LandingMotion() {
  const lite = useLandingLite()

  // Time-based CSS loops (floats, waves, marquees, twinkles) pause while their section is off screen, so the
  // compositor only spends frames on what the reader can see. CSS keys the pause off data-offscreen.
  useEffect(() => {
    const blocks = Array.from(document.querySelectorAll<HTMLElement>('main > *, footer'))
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const block = entry.target as HTMLElement
        if (entry.isIntersecting) delete block.dataset.offscreen
        else block.dataset.offscreen = ''
      }
    }, { rootMargin: '160px 0px' })
    blocks.forEach(block => observer.observe(block))
    return () => {
      observer.disconnect()
      blocks.forEach(block => { delete block.dataset.offscreen })
    }
  }, [])

  // Headings change height when the web fonts swap in and when they are split into lines, and pictures can land after
  // the first layout. Every ScrollTrigger on the page measured before that, so their start and end lines would sit a few
  // pixels off (most visible on the tutor window, whose scroll plays the correction). Measure again once, after the
  // fonts (on the next frame, so the heading splits above have run) and again when the page has finished loading.
  useEffect(() => {
    let live = true
    let frame = 0
    const measure = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(() => { if (live) ScrollTrigger.refresh() })
    }
    document.fonts.ready.then(measure)
    if (document.readyState !== 'complete') window.addEventListener('load', measure, { once: true })
    return () => {
      live = false
      cancelAnimationFrame(frame)
      window.removeEventListener('load', measure)
    }
  }, [])

  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()
    const splits: SplitText[] = []

    media.add('(prefers-reduced-motion: no-preference)', () => {
      const fold = window.innerHeight * .88

      const cleanups: (() => void)[] = []

      // Headings: split once the fonts have their final metrics, so lines break where the reader will see them.
      // The rise itself is a browser-run animation (see cssEnter), so it stays smooth on 120 Hz iPhones.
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

      // Copy without an entrance of its own (kickers, captions, panels) rises once as it arrives. The value of
      // data-rise is a delay, so neighbours that arrive together still land one after another.
      for (const element of document.querySelectorAll<HTMLElement>('[data-rise]')) {
        cleanups.push(cssEnter([element], {
          from: 'translate3d(0, 26px, 0)', opacity: 0, duration: 1, ease: easeOutExpo, delay: Number(element.dataset.rise) || 0,
          trigger: element, start: 'top 92%',
        }))
      }

      const facts = document.querySelector<HTMLElement>('[data-facts]')
      if (facts && facts.getBoundingClientRect().top > fold) {
        cleanups.push(cssEnter(Array.from(facts.children) as HTMLElement[], {
          from: 'translate3d(0, 34px, 0)', opacity: 0, duration: .8, ease: easeOutCubic, stagger: .07,
          trigger: facts, start: 'top 84%',
        }))
        // Each value scrambles and settles into its real text as its cell lands, like a departures board. Lowercase
        // letters only, so a scrambled word is never wider than the real one and the cells never reflow mid-play.
        const values = Array.from(facts.querySelectorAll<HTMLElement>('[data-scramble]'))
        const watch = ScrollTrigger.create({
          trigger: facts, start: 'top 84%', once: true,
          onEnter: () => values.forEach((value, index) => gsap.to(value, {
            duration: 1.2, delay: .16 + index * .07, ease: 'none',
            scrambleText: { text: value.dataset.scramble ?? '', chars: 'abcdefghijklmnopqrstuvwxyz', revealDelay: .3, speed: .5 },
          })),
        })
        cleanups.push(() => {
          watch.kill()
          gsap.killTweensOf(values)
          for (const value of values) value.textContent = value.dataset.scramble ?? ''
        })
      }

      // Recursos: the feature rows arrive as a batch. Rows that reach the line together play one after another, and
      // inside each row the title, the text and the picture follow each other, so the section reads as one cascade.
      const features = Array.from(document.querySelectorAll<HTMLElement>('[data-feature]'))
        .filter(feature => feature.getBoundingClientRect().top > fold)
      if (features.length) {
        const held = new Map(features.map(feature => [feature, holdEnter(Array.from(feature.children) as HTMLElement[], {
          from: 'translate3d(0, 34px, 0)', opacity: 0, duration: 1, ease: easeOutExpo, stagger: .08,
        })]))
        const batch = ScrollTrigger.batch(features, {
          start: 'top 86%', once: true, interval: .12,
          onEnter: arrived => arrived.forEach((feature, index) => held.get(feature as HTMLElement)?.play(index * .14)),
        })
        cleanups.push(() => {
          batch.forEach(trigger => trigger.kill())
          held.forEach(entry => entry.cancel())
        })
      }

      // The closing window lifts onto the scene once, on a clock, so nothing large keeps moving under the scroll.
      const closing = document.querySelector<HTMLElement>('[data-final-window]')
      if (closing && closing.getBoundingClientRect().top > fold) {
        cleanups.push(cssEnter([closing], {
          from: 'translate3d(0, 90px, 0) scale(.9)', opacity: 0, duration: 1.3, ease: easeOutExpo,
          trigger: closing, start: 'top 88%',
        }))
      }

      // Blitz: the word snaps in letter by letter, the copy follows, then the game card swings up out of the
      // scene in 3D. All browser-run animations started once, so they run on the compositor at the screen's rate.
      const blitzWord = document.querySelector<HTMLElement>('[data-blitz-word]')
      if (blitzWord) {
        const run = () => {
          if (!live) return
          const split = SplitText.create(blitzWord, { type: 'chars' })
          splits.push(split)
          cleanups.push(cssEnter(split.chars as HTMLElement[], {
            from: 'translate3d(0, .42em, 0) rotate(9deg) scale(.86)', opacity: 0, origin: '0% 100%',
            duration: 1.2, ease: easeOutExpo, stagger: .075, trigger: blitzWord, start: 'top 82%', onDone: () => split.revert(),
          }))
        }
        document.fonts.ready.then(run)
        cleanups.push(cssEnter(Array.from(document.querySelectorAll<HTMLElement>('[data-blitz-line]')), {
          from: 'translate3d(0, 28px, 0)', opacity: 0, duration: 1, ease: easeOutCubic, stagger: .09, delay: .2,
          trigger: blitzWord, start: 'top 82%',
        }))
      }
      const blitzCard = document.querySelector<HTMLElement>('[data-blitz-card]')
      if (blitzCard) {
        cleanups.push(cssEnter([blitzCard], {
          from: 'perspective(1400px) translate3d(0, 110px, 0) rotateX(22deg) scale(.92)',
          to: 'perspective(1400px) translate3d(0, 0, 0) rotateX(0deg) scale(1)',
          opacity: 0, origin: '50% 0%', duration: 1.5, ease: easeOutExpo, delay: .15, trigger: blitzCard, start: 'top 90%',
        }))
      }

      // Without scroll-driven CSS (Safari before it shipped), the feature visuals play their entrance on a clock instead.
      if (!CSS.supports('animation-timeline: view()')) {
        const grid = document.querySelector<HTMLElement>(`.${styles.featureGrid}`)
        const pick = (selector: string) => Array.from(grid?.querySelectorAll<HTMLElement>(selector) ?? [])
        if (grid) {
          cleanups.push(
            cssEnter(pick(`.${styles.visualPhone} span`), { from: 'translate3d(0, 90px, 0)', duration: 1.2, ease: easeOutExpo, trigger: grid, start: 'top 80%' }),
            cssEnter(pick(`.${styles.visualWave} i`), { from: 'scaleY(.12)', duration: .9, ease: easeOutExpo, stagger: .025, trigger: grid, start: 'top 80%' }),
            cssEnter(pick(`.${styles.reviewGrades} button`), { from: 'scale(.7)', opacity: 0, duration: .8, ease: 'cubic-bezier(.34, 1.56, .64, 1)', stagger: .08, delay: .2, trigger: grid, start: 'top 80%' }),
            cssEnter(pick(`.${styles.modeToggle}`), { from: 'translate3d(0, 40px, 0) scale(.92)', opacity: 0, duration: 1, ease: easeOutExpo, delay: .25, trigger: grid, start: 'top 80%' }),
          )
        }
      }

      return () => {
        live = false
        cleanups.forEach(cleanup => cleanup())
      }
    })

    // Touch screens: the footer name climbs out of the floor once, letter by letter, on a clock.
    media.add('(prefers-reduced-motion: no-preference) and (hover: none)', () => {
      const giant = document.querySelector<HTMLElement>('[data-footer-giant]')
      if (!giant) return
      return cssEnter(Array.from(giant.children) as HTMLElement[], {
        from: 'translate3d(0, 75%, 0) rotate(4deg)', origin: '0% 100%', duration: 1.4, ease: easeOutExpo, stagger: .08,
        trigger: giant, start: 'top 95%',
      })
    })

    // The footer name climbs with the scroll on mouse screens.
    media.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', () => {
      const giant = document.querySelector<HTMLElement>('[data-footer-giant]')
      if (giant) {
        // force3D keeps each letter on its own layer for the whole scrub. With the default ('auto') GSAP drops the
        // layer whenever the scrub settles and promotes it again on the next scroll, and each swap repaints a glyph
        // hundreds of pixels tall: the hitch at the very end of the page.
        gsap.fromTo(giant.children, { yPercent: 70 }, {
          yPercent: 0, ease: 'none', stagger: .08, force3D: true,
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
        // The button's resting centre, measured once per hover instead of on every pointer move (a mouse at 1000 Hz
        // fires far more moves than the screen has frames). The current lean is taken out of the measurement, so the
        // pull no longer chases its own offset and jitters.
        let centre: { x: number; y: number } | null = null
        const measure = () => {
          const box = button.getBoundingClientRect()
          return {
            x: box.left + box.width / 2 - (gsap.getProperty(button, 'x') as number),
            y: box.top + box.height / 2 - (gsap.getProperty(button, 'y') as number),
          }
        }
        const move = (event: PointerEvent) => {
          centre ??= measure()
          toX((event.clientX - centre.x) * .22)
          toY((event.clientY - centre.y) * .3)
        }
        const leave = () => { centre = null; toX(0); toY(0) }
        // A scroll under a resting pointer moves the button, so the next move measures again.
        const forget = () => { centre = null }
        button.addEventListener('pointermove', move)
        button.addEventListener('pointerleave', leave)
        window.addEventListener('scroll', forget, { passive: true })
        cleanups.push(() => {
          button.removeEventListener('pointermove', move)
          button.removeEventListener('pointerleave', leave)
          window.removeEventListener('scroll', forget)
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
