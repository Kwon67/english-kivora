import { gsap } from '@/lib/gsap'

export function setupSectionMotion(root: HTMLElement) {
  const chapters = root.querySelectorAll('main > section:not([aria-labelledby="hero-title"]), [data-field-reveal]')
  for (const chapter of chapters) {
    if (chapter.getBoundingClientRect().top <= window.innerHeight * .9) continue
    const content = chapter.hasAttribute('data-field-reveal') ? chapter : Array.from(chapter.children).filter(element => !element.matches('h2'))
    gsap.from(content, {
      y: 14, opacity: .55, duration: .48, stagger: .055, ease: 'power2.out',
      clearProps: 'transform,opacity',
      scrollTrigger: { trigger: chapter, start: 'top 90%', once: true },
    })
  }

  const rail = root.querySelector('[data-level-rail]')
  if (rail) {
    gsap.from(rail.querySelectorAll('button'), {
      y: 8, duration: .36, stagger: .035, ease: 'power2.out', clearProps: 'transform',
      scrollTrigger: { trigger: rail, start: 'top 94%', once: true },
    })
  }
}
