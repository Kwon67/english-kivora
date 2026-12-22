import { gsap } from '@/lib/gsap'
import { SIGNATURE, songTimes, type SongStep } from '@/lib/sound/score'
import { readParts } from '@/features/profile/characters/figureActs'
import type { KivoraCharacterId } from '@/features/profile/characters/characters'

/**
 * A coreografia do fim da lição, contra os mesmos tempos da partitura: cada bambu chega ao topo na nota dele, e no motivo
 * o personagem encolhe no Ki, sai do chão no VÓ e pousa no ra. O pouso é que faz tudo florir, a partir dos pés dele.
 */
const parts = (svg: SVGSVGElement, name: string) => [...svg.querySelectorAll<SVGGElement>(`[data-s='${name}']`)]

export function performSong(svg: SVGSVGElement, character: KivoraCharacterId, steps: SongStep[], ending: 'signature' | 'rest', opening = 0) {
  const get = readParts(svg)
  const canes = parts(svg, 'cane')
  const leaves = canes.map((cane) => [...cane.querySelectorAll<SVGGElement>("[data-s='leaf']")])
  const blooms = canes.map((cane) => [...cane.querySelectorAll<SVGGElement>("[data-s='bloom']")])
  const { step, at, end } = songTimes(steps.length)
  /** Os dois lados abrem espelhados, do caule para fora. */
  const fold = (leaf: SVGGElement, angle: number) => -angle * Number(leaf.dataset.side)
  gsap.set([...canes, ...leaves.flat(), ...blooms.flat()], { svgOrigin: '0 0' })
  gsap.set(canes, { scaleY: 0, scaleX: 1 })
  gsap.set([...leaves.flat(), ...blooms.flat()], { scale: 0 })

  const show = gsap.timeline({ delay: opening })
  const climb = Math.min(0.2, Math.max(0.12, step * 1.1))

  canes.forEach((cane, i) => {
    show.to(cane, { scaleY: 1.05, duration: climb, ease: 'power3.out' }, Math.max(0, at[i] - climb * 0.72))
      .to(cane, { scaleY: 1, duration: 0.55, ease: 'elastic.out(1, 0.42)' }, at[i] + climb * 0.28)
    for (const leaf of leaves[i]) show.fromTo(leaf, { scale: 0, rotation: fold(leaf, 50) }, { scale: 1, rotation: 0, duration: 0.6, ease: 'back.out(2.2)' }, at[i] + 0.02)
    // Its neighbour gives it room.
    if (i > 0 && steps.length <= 14) show.to(canes[i - 1], { rotation: -2.4, duration: 0.09, ease: 'power2.out' }, at[i]).to(canes[i - 1], { rotation: 0, duration: 0.6, ease: 'elastic.out(1, 0.4)' }, at[i] + 0.09)
  })

  // The learner's character follows the music from the first cane to the one beside it, nodding on the beat.
  const beats = step >= 0.13 ? 1 : 2
  show.set(get('look'), { x: -2.4, y: -0.6 }, 0)
    .fromTo(get('head'), { rotation: -7 }, { rotation: -2, duration: end, ease: 'none' }, 0)
    .to(get('look'), { x: -1.2, y: 0, duration: end, ease: 'none' }, 0)
  for (let i = 0; i < at.length; i += beats) {
    const beat = step * beats
    show.to(get('figure'), { y: 2.6, scaleY: 0.985, duration: Math.min(0.08, beat * 0.4), ease: 'power2.out' }, at[i])
      .to(get('figure'), { y: 0, scaleY: 1, duration: Math.min(0.16, beat * 0.55), ease: 'sine.inOut' }, at[i] + Math.min(0.08, beat * 0.4))
  }

  if (ending === 'rest') {
    show.to(get('look'), { x: 0, y: 0, duration: 0.24, ease: 'power2.out' }, end)
      .to(get('head'), { rotation: 5, duration: 0.45, ease: 'back.out(1.8)' }, end)
      .to(get('eyes'), { scaleY: 0.1, duration: 0.07, ease: 'power2.in' }, end + 0.3).to(get('eyes'), { scaleY: 1, duration: 0.14, ease: 'power2.out' }, end + 0.38)
      .to(get('head'), { rotation: 0, duration: 0.6, ease: 'back.out(1.6)' }, end + 1)
    return show
  }

  const ki = end + SIGNATURE.ki, vo = end + SIGNATURE.vo, ra = end + SIGNATURE.ra
  const air = ra - vo
  const loose = [...get('ear'), ...get('tuft'), ...get('gill')]
  show.to(get('look'), { x: 0, y: -0.8, duration: 0.14, ease: 'power2.out' }, ki)
    .to(get('head'), { rotation: 0, duration: 0.14, ease: 'power2.out' }, ki)
    .to(get('figure'), { y: 7, scaleX: 1.05, scaleY: 0.9, duration: vo - ki, ease: 'power2.out' }, ki)
    .to(get('figure'), { y: -19, scaleX: 0.97, scaleY: 1.05, duration: air * 0.5, ease: 'power2.out' }, vo)
    .to(get('figure'), { y: 0, duration: air * 0.5, ease: 'power2.in' }, vo + air * 0.5)
    .to(get('figure'), { scaleX: 1.07, scaleY: 0.88, duration: 0.07, ease: 'power2.out' }, ra)
    .to(get('figure'), { scaleX: 1, scaleY: 1, duration: 0.8, ease: 'elastic.out(1, 0.42)' }, ra + 0.07)
    .to(get('head'), { rotation: 7, duration: 0.3, ease: 'back.out(2)' }, ra + 0.1)
    .to(get('head'), { rotation: 0, duration: 0.6, ease: 'back.out(1.6)' }, ra + 0.9)
    .to(get('eyes'), { scaleY: 0.1, duration: 0.07, ease: 'power2.in' }, ra + 0.42).to(get('eyes'), { scaleY: 1, duration: 0.14, ease: 'power2.out' }, ra + 0.5)
  if (loose.length) show.to(loose, { rotation: -11, duration: 0.16, ease: 'power2.out' }, vo + 0.04)
    .to(loose, { rotation: 8, duration: 0.12, ease: 'power2.in' }, ra - 0.1)
    .to(loose, { rotation: 0, duration: 0.9, ease: 'elastic.out(1, 0.36)' }, ra + 0.02)

  // The landing travels through the ground: nearest cane first, each one hops and opens its second leaf.
  canes.forEach((cane, i) => {
    const wave = ra + Math.min(0.34, (canes.length - 1 - i) * 0.03)
    show.to(cane, { y: -7, scaleY: 1.02, duration: 0.11, ease: 'power2.out' }, wave)
      .to(cane, { y: 0, scaleY: 1, duration: 0.6, ease: 'bounce.out' }, wave + 0.11)
    blooms[i].forEach((bloom, order) => {
      show.fromTo(bloom, { scale: 0, rotation: fold(bloom, 44) }, { scale: 1, rotation: 0, duration: 0.7, ease: 'back.out(2.6)' }, wave + Math.floor(order / 2) * 0.05)
    })
  })
  return show
}

/** Um toque num bambu já crescido. */
export function pluckCane(svg: SVGSVGElement, index: number) {
  const cane = parts(svg, 'cane')[index]
  if (!cane || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const leaves = cane.querySelectorAll("[data-s='leaf'], [data-s='bloom']")
  gsap.timeline({ defaults: { overwrite: 'auto' } })
    .to(cane, { scaleY: 0.95, rotation: index % 2 ? 2.4 : -2.4, duration: 0.05, ease: 'power2.out' })
    .to(cane, { scaleY: 1, rotation: 0, duration: 0.8, ease: 'elastic.out(1.1, 0.32)' })
    .fromTo(leaves, { rotation: -14 }, { rotation: 0, duration: 0.8, ease: 'elastic.out(1, 0.35)' }, 0.03)
}
