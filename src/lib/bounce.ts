const reduced = () => typeof matchMedia !== 'function' || matchMedia('(prefers-reduced-motion: reduce)').matches

/** A small elastic bounce, on the `scale` property so the element's own transform is untouched. */
export function bounce(target: Element | null | undefined, delay = 40) {
  if (!target || typeof (target as HTMLElement).animate !== 'function' || reduced()) return
  target.getAnimations().forEach((animation) => { if (animation.id === 'burst-bounce') animation.cancel() })
  target.animate(
    [
      { scale: '1' },
      { scale: '1.045', offset: 0.3 },
      { scale: '0.985', offset: 0.62 },
      { scale: '1.008', offset: 0.82 },
      { scale: '1' },
    ],
    { id: 'burst-bounce', duration: 620, delay, easing: 'ease-out' },
  )
}
