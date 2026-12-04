import { gsap } from '@/lib/gsap'

export function setupHeroMotion(container: HTMLElement) {
  if (document.hidden || container.querySelector('[data-hero-copy]')!.getBoundingClientRect().bottom <= 0) return
  const select = gsap.utils.selector(container)
  const enter = { y: 14, opacity: .55, clearProps: 'transform,opacity' }
  gsap.timeline({ defaults: { duration: .52, ease: 'power2.out' } })
    .from(select('#hero-title:not([data-split])'), enter, 0)
    .from(select('[data-hero-copy] > p:last-of-type'), enter, .06)
    .from(select('[data-hero-actions]'), enter, .12)
    .from(select('[data-hero-art]'), { ...enter, opacity: .7, duration: .6 }, .16)
}
