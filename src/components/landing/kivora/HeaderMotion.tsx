'use client'

import { useGSAP, ScrollTrigger, gsap } from '@/lib/gsap'
import { motionOk } from '@/lib/motionMedia'
import styles from './KivoraLanding.module.css'

/**
 * The floating bar follows the reader:
 * - a lime pill sits behind the link of the section being read and glides to the next one (a CSS transition on
 *   clip-path, so the bar never re-lays out and nothing here runs per frame);
 * - the bar slides away while the reader scrolls down into the page and comes back as soon as they scroll up
 *   (a CSS transition on transform, toggled by a data attribute, so the compositor plays it at the screen's rate).
 */
export default function HeaderMotion() {
  useGSAP(() => {
    const header = document.querySelector<HTMLElement>(`.${styles.header}`)
    const nav = header?.querySelector<HTMLElement>('nav')
    if (!header || !nav) return
    const links = Array.from(nav.querySelectorAll<HTMLAnchorElement>('a[href^="#"]'))
    const list = links[0]?.parentElement
    const cleanups: (() => void)[] = []

    if (list && links.length) {
      const pill = document.createElement('span')
      pill.className = styles.navPill
      pill.setAttribute('aria-hidden', 'true')
      list.append(pill)
      cleanups.push(() => pill.remove())

      let current: HTMLAnchorElement | null = null
      const place = (link: HTMLAnchorElement | null) => {
        if (current && current !== link) current.removeAttribute('aria-current')
        current = link
        if (!link) { pill.dataset.on = 'false'; return }
        link.setAttribute('aria-current', 'location')
        const box = list.getBoundingClientRect()
        const area = link.getBoundingClientRect()
        // The pill overhangs the list by 14px each side; the clip leaves only the part behind this link, with that
        // same 14px of padding around it.
        const left = Math.max(0, area.left - box.left)
        const right = Math.max(0, box.right - area.right)
        pill.style.clipPath = `inset(0px ${right}px 0px ${left}px round 999px)`
        // The first placement lands without gliding from the list's edge.
        if (pill.dataset.on === undefined) requestAnimationFrame(() => { pill.dataset.on = 'true' })
        else pill.dataset.on = 'true'
      }

      const active = new Set<HTMLAnchorElement>()
      for (const link of links) {
        const section = document.querySelector<HTMLElement>(link.hash)
        if (!section) continue
        const watch = ScrollTrigger.create({
          trigger: section, start: 'top 45%', end: 'bottom 45%',
          onToggle: self => {
            if (self.isActive) active.add(link)
            else active.delete(link)
            // With two sections touching at the line, the one further down the page wins.
            place(links.filter(item => active.has(item)).at(-1) ?? null)
          },
          // A new width (window resize, fonts) moves the link, so place the pill again.
          onRefresh: () => { if (current) place(current) },
        })
        cleanups.push(() => watch.kill())
      }
      cleanups.push(() => current?.removeAttribute('aria-current'))
    }

    // The bar only hides once the hero is behind the reader, and never with reduced motion or focus inside it (CSS).
    const media = gsap.matchMedia()
    media.add(motionOk, () => {
      const watch = ScrollTrigger.create({
        start: 0, end: 'max',
        onUpdate: self => {
          const hide = self.direction === 1 && self.scroll() > window.innerHeight * .7
          if (hide) header.dataset.hidden = ''
          else delete header.dataset.hidden
        },
      })
      return () => { watch.kill(); delete header.dataset.hidden }
    })

    return () => {
      media.revert()
      cleanups.forEach(cleanup => cleanup())
    }
  })

  return null
}
