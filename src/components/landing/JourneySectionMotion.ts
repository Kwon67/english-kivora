import { gsap } from '@/lib/gsap'

export function setupSectionMotion(root: HTMLElement) {
  const rail = root.querySelector('[data-level-rail]')
  if (rail) {
    gsap.from(rail.querySelectorAll('button'), {
      y: 8, duration: .36, stagger: .035, ease: 'power2.out', clearProps: 'transform',
      scrollTrigger: { trigger: rail, start: 'top 94%', once: true },
    })
  }
}
