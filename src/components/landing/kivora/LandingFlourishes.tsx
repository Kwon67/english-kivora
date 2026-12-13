'use client'

import { gsap, useGSAP, ScrollTrigger } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import { cssEnter, easeOutExpo } from './cssEnter'

const spring = 'cubic-bezier(.34, 1.56, .64, 1)'
const confettiColors = ['var(--k-lime)', 'var(--k-olive)', '#e6c98f', 'var(--k-sky)', 'var(--k-lime)', 'var(--k-olive-dark)', '#e6c98f', 'var(--k-sky)']

/**
 * A ring burst around a button: two rings swing out with a bounce and small pieces fly off and drop, like the
 * confetti of the app. Built on the spot, played by the browser (transform and opacity only) and removed at the end.
 */
function burst(host: HTMLElement, target: HTMLElement) {
  const hostBox = host.getBoundingClientRect()
  const box = target.getBoundingClientRect()
  const layer = document.createElement('span')
  layer.setAttribute('aria-hidden', 'true')
  Object.assign(layer.style, {
    position: 'absolute', left: `${box.left - hostBox.left + box.width / 2}px`, top: `${box.top - hostBox.top + box.height / 2}px`,
    width: '0', height: '0', pointerEvents: 'none', zIndex: '2',
  })
  host.appendChild(layer)
  const animations: Animation[] = []
  const size = Math.max(box.height * 1.4, 64)
  ;['var(--k-lime)', 'var(--k-olive)'].forEach((color, index) => {
    const ring = document.createElement('i')
    Object.assign(ring.style, {
      position: 'absolute', left: `${-size / 2}px`, top: `${-size / 2}px`, width: `${size}px`, height: `${size}px`,
      borderRadius: '50%', border: `2px solid ${color}`, boxSizing: 'border-box',
    })
    layer.appendChild(ring)
    animations.push(ring.animate([
      { transform: 'scale(.35)', opacity: 1 },
      { transform: `scale(${index ? 2.4 : 1.8})`, opacity: 1, offset: .55 },
      { transform: `scale(${index ? 2.7 : 2.05})`, opacity: 0 },
    ], { duration: 900, delay: index * 110, easing: spring, fill: 'both' }))
  })
  confettiColors.forEach((color, index) => {
    const piece = document.createElement('i')
    const angle = (index / confettiColors.length) * Math.PI * 2 + .3
    const reach = size * (.95 + (index % 3) * .18)
    const x = Math.cos(angle) * reach
    const y = Math.sin(angle) * reach * .75
    Object.assign(piece.style, {
      position: 'absolute', left: '-3px', top: '-4px', width: '6px', height: '8px', borderRadius: '2px', background: color,
    })
    layer.appendChild(piece)
    animations.push(piece.animate([
      { transform: 'translate3d(0, 0, 0) rotate(0deg) scale(.4)', opacity: 1 },
      { transform: `translate3d(${x}px, ${y}px, 0) rotate(${140 + index * 35}deg) scale(1)`, opacity: 1, offset: .55 },
      { transform: `translate3d(${x * 1.08}px, ${y + 26}px, 0) rotate(${220 + index * 35}deg) scale(.9)`, opacity: 0 },
    ], { duration: 1100, delay: 60, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'both' }))
  })
  Promise.all(animations.map(animation => animation.finished)).then(() => layer.remove(), () => layer.remove())
  return () => layer.remove()
}

/**
 * Flourishes for the sections that had little life of their own: the icons on the dark band draw themselves, the Pro
 * card turns over out of the free one and its checks draw in, the cards lean toward a mouse, and the closing "hello"
 * types itself, waves and throws a ring burst around the button. Each one is armed only when motion is welcome and the
 * section is still below the fold, so nothing the reader already sees is hidden and played again.
 */
export default function LandingFlourishes() {
  const lite = useLandingLite()

  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()

    media.add('(prefers-reduced-motion: no-preference)', () => {
      const fold = window.innerHeight * .88
      const cleanups: (() => void)[] = []
      const timers = new Set<number>()
      const later = (run: () => void, ms: number) => {
        const id = window.setTimeout(() => { timers.delete(id); run() }, ms)
        timers.add(id)
      }

      // The dark band: CSS draws each icon once data-in lands (KivoraLanding.module.css, "Fact icons").
      const facts = document.querySelector<HTMLElement>('[data-facts]')
      if (facts && facts.getBoundingClientRect().top > fold) {
        facts.dataset.armed = ''
        const watch = ScrollTrigger.create({ trigger: facts, start: 'top 84%', once: true, onEnter: () => { facts.dataset.in = '' } })
        cleanups.push(() => { watch.kill(); delete facts.dataset.armed; delete facts.dataset.in })
      }

      // Preços: the free card rises, then the Pro card turns over out of it like the back of the same card and lands
      // beside it (below it on a phone, where the cards stack). The checks of each card draw in once it has landed.
      const plans = document.querySelector<HTMLElement>('[data-plans]')
      const free = plans?.querySelector<HTMLElement>('[data-plan="free"]')
      const pro = plans?.querySelector<HTMLElement>('[data-plan="pro"]')
      if (plans && free && pro && plans.getBoundingClientRect().top > fold) {
        plans.dataset.armed = ''
        const stacked = getComputedStyle(plans).gridTemplateColumns.trim().split(/\s+/).length < 2
        const dx = pro.offsetLeft - free.offsetLeft
        const dy = pro.offsetTop - free.offsetTop
        const turn = stacked
          ? { from: `perspective(2000px) translate3d(0, ${-dy}px, 0) rotateX(-180deg)`, to: 'perspective(2000px) translate3d(0, 0, 0) rotateX(0deg)' }
          : { from: `perspective(2000px) translate3d(${-dx}px, 0, 0) rotateY(180deg)`, to: 'perspective(2000px) translate3d(0, 0, 0) rotateY(0deg)' }
        pro.style.backfaceVisibility = 'hidden'
        pro.style.setProperty('-webkit-backface-visibility', 'hidden')
        cleanups.push(
          cssEnter([free], { from: 'translate3d(0, 70px, 0)', duration: 1.1, ease: easeOutExpo, trigger: plans, start: 'top 80%' }),
          cssEnter([pro], {
            ...turn, origin: '50% 50%', duration: 1.6, ease: 'cubic-bezier(.22, 1, .36, 1)', delay: .3, trigger: plans, start: 'top 80%',
            onDone: () => { pro.style.backfaceVisibility = ''; pro.style.removeProperty('-webkit-backface-visibility') },
          }),
        )
        const watch = ScrollTrigger.create({
          trigger: plans, start: 'top 80%', once: true,
          onEnter: () => {
            later(() => { free.dataset.in = '' }, 450)
            later(() => { pro.dataset.in = '' }, 1250)
          },
        })
        cleanups.push(() => {
          watch.kill()
          delete plans.dataset.armed
          delete free.dataset.in
          delete pro.dataset.in
          pro.style.backfaceVisibility = ''
          pro.style.removeProperty('-webkit-backface-visibility')
        })
      }

      // Chamada final: once the heading has risen, "hello" types itself one letter at a time behind a caret, then the
      // letters wave and a ring burst goes off around the button on touch screens (a mouse gets it on hover below).
      const closing = document.querySelector<HTMLElement>('[data-final-window]')
      const heading = closing?.querySelector<HTMLElement>('h2')
      if (closing && heading && closing.getBoundingClientRect().top > fold) {
        closing.dataset.armed = ''
        const touch = window.matchMedia('(hover: none)').matches
        const watch = ScrollTrigger.create({
          trigger: heading, start: 'top 80%', once: true,
          onEnter: () => {
            let typed = 0
            const type = () => {
              typed += 1
              closing.dataset.typed = String(typed)
              if (typed < 5) return later(type, 120)
              later(() => {
                closing.dataset.waved = ''
                const actions = closing.querySelector<HTMLElement>('[data-final-actions]')
                const button = actions?.querySelector<HTMLElement>('[data-cta]')
                if (touch && actions && button) later(() => cleanups.push(burst(actions, button)), 500)
                later(() => { closing.dataset.done = '' }, 2600)
              }, 260)
            }
            later(type, 1300)
          },
        })
        // Pointing at the heading waves the word again.
        const wave = () => {
          if (!('done' in closing.dataset)) return
          delete closing.dataset.waved
          void closing.offsetWidth
          closing.dataset.waved = ''
        }
        heading.addEventListener('pointerenter', wave)
        cleanups.push(() => {
          watch.kill()
          heading.removeEventListener('pointerenter', wave)
          for (const key of ['armed', 'typed', 'waved', 'done']) delete closing.dataset[key]
        })
      }

      return () => {
        timers.forEach(id => window.clearTimeout(id))
        timers.clear()
        cleanups.forEach(cleanup => cleanup())
      }
    })

    // Mouse screens: the pricing cards lean toward the pointer and lift a little; the final button throws its ring
    // burst when the pointer arrives (at most every 1.4 s).
    media.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', () => {
      const cleanups: (() => void)[] = []
      for (const plan of document.querySelectorAll<HTMLElement>('[data-plans] [data-plan]')) {
        gsap.set(plan, { transformPerspective: 1100 })
        plan.style.transition = 'none'
        const tiltX = gsap.quickTo(plan, 'rotationX', { duration: .7, ease: 'power3.out' })
        const tiltY = gsap.quickTo(plan, 'rotationY', { duration: .7, ease: 'power3.out' })
        const lift = gsap.quickTo(plan, 'y', { duration: .7, ease: 'power3.out' })
        let box: DOMRect | null = null
        const enter = () => { box = plan.getBoundingClientRect(); lift(-6) }
        const move = (event: PointerEvent) => {
          box ??= plan.getBoundingClientRect()
          const x = (event.clientX - box.left) / box.width - .5
          const y = (event.clientY - box.top) / box.height - .5
          tiltY(x * 7)
          tiltX(y * -6)
        }
        const leave = () => { box = null; tiltX(0); tiltY(0); lift(0) }
        const forget = () => { box = null }
        plan.addEventListener('pointerenter', enter)
        plan.addEventListener('pointermove', move)
        plan.addEventListener('pointerleave', leave)
        window.addEventListener('scroll', forget, { passive: true })
        cleanups.push(() => {
          plan.removeEventListener('pointerenter', enter)
          plan.removeEventListener('pointermove', move)
          plan.removeEventListener('pointerleave', leave)
          window.removeEventListener('scroll', forget)
          plan.style.transition = ''
          gsap.set(plan, { clearProps: 'transform' })
        })
      }

      const actions = document.querySelector<HTMLElement>('[data-final-actions]')
      const button = actions?.querySelector<HTMLElement>('[data-cta]')
      if (actions && button) {
        let quietUntil = 0
        const clear: (() => void)[] = []
        const pop = () => {
          if (performance.now() < quietUntil) return
          quietUntil = performance.now() + 1400
          clear.push(burst(actions, button))
        }
        button.addEventListener('pointerenter', pop)
        cleanups.push(() => { button.removeEventListener('pointerenter', pop); clear.forEach(run => run()) })
      }
      return () => cleanups.forEach(cleanup => cleanup())
    })

    return () => media.revert()
  }, { dependencies: [lite], revertOnUpdate: true })

  return null
}
