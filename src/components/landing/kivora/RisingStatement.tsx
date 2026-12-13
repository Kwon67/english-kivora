'use client'

import { useRef } from 'react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import { cssEnter } from './cssEnter'
import styles from './KivoraLanding.module.css'

/** A large statement said out loud: a speech bubble pops up with a bounce and the line types itself into it behind a
 *  caret. On mouse screens the line also rises into place and sinks behind the dark band as you scroll.
 *  The bubble keeps its full size from the first frame (an invisible copy of the line holds it), so typing never moves
 *  the page, and every letter that is shown is fully dark. */
export default function RisingStatement({ children }: { children: string }) {
  const wrap = useRef<HTMLDivElement>(null)
  const lite = useLandingLite()

  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', () => {
      // Scroll-scrubbed motion runs here only on mouse screens; a JS scrub runs at 60 Hz on iPhone Safari.
      const line = wrap.current!.querySelector('p')
      gsap.fromTo(line, { yPercent: -14 }, {
        yPercent: 0,
        ease: 'none',
        scrollTrigger: { trigger: wrap.current, start: 'top bottom', end: 'bottom top', scrub: .6 },
      })
    })
    // Every screen: the bubble pops (a browser-run animation, 120 Hz on iPhone), then the line types itself.
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const root = wrap.current!
      const bubble = root.querySelector<HTMLElement>('[data-bubble]')
      const typed = root.querySelector<HTMLElement>('[data-say]')
      if (!bubble || !typed) return
      // Already on screen (a reload that kept the scroll): leave the line as it is.
      if (root.getBoundingClientRect().top <= window.innerHeight * .85) return
      const text = children
      typed.textContent = ''
      root.dataset.typing = ''
      let timer = 0
      const pop = cssEnter([bubble], {
        from: 'translate3d(0, 34%, 0) scale(.5) rotate(-7deg)', origin: '10% 100%', duration: 1, ease: 'cubic-bezier(.34, 1.56, .64, 1)',
        trigger: root, start: 'top 85%',
      })
      const proxy = { chars: 0 }
      let shown = 0
      const tween = gsap.to(proxy, {
        chars: text.length, duration: text.length * .055, ease: 'none', delay: .4,
        scrollTrigger: { trigger: root, start: 'top 85%', once: true },
        onUpdate: () => {
          const next = Math.round(proxy.chars)
          if (next !== shown) { shown = next; typed.textContent = text.slice(0, next) }
        },
        onComplete: () => { timer = window.setTimeout(() => { delete root.dataset.typing }, 3200) },
      })
      return () => {
        tween.scrollTrigger?.kill()
        tween.kill()
        pop()
        window.clearTimeout(timer)
        typed.textContent = text
        delete root.dataset.typing
      }
    })
    return () => media.revert()
  }, { scope: wrap, dependencies: [lite, children], revertOnUpdate: true })

  return (
    <div ref={wrap} className={styles.statement} aria-hidden="true">
      <p>
        <span className={styles.sayBubble} data-bubble>
          <span className={styles.sayGhost}>{children}</span>
          <span className={styles.sayTyped}><span data-say>{children}</span><i className={styles.sayCaret} /></span>
        </span>
      </p>
    </div>
  )
}
