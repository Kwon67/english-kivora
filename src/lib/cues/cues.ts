import { gsap } from '@/lib/gsap'
import { SIGNATURE, WRONG } from '@/lib/sound/score'
import { dropLeaf, growAlmost, growBud, growSignature, growSprig, sheet } from './sprig'

/**
 * Leva os brotos e as folhas (sprig.ts) para a resposta certa da tela. Eles vivem numa camada própria no fim do body, por
 * cima de tudo e sem receber toque: nenhuma tela muda de tamanho por causa deles e nenhum botão espera por eles.
 *
 * Um broto fica enquanto a resposta dele estiver na tela, ou `hold` segundos quando ela continua lá depois.
 * Com menos movimento, o broto aparece pronto e a resposta não se dobra.
 */
type Options = {
  /** Distância da borda direita do alvo, em pixels. */
  inset?: number
  size?: number
  hold?: number
  /** O alvo não reage: é só o lugar. */
  still?: boolean
}
type Cue = { target: Element; svg: SVGSVGElement; inset: number; until: number; timeline: gsap.core.Timeline }

const cues = new Set<Cue>()
let layer: HTMLElement | null = null
let frame = 0

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function place({ svg, target, inset }: Cue) {
  const box = target.getBoundingClientRect()
  svg.style.transform = `translate3d(${box.right + window.scrollX - inset}px, ${box.top + window.scrollY}px, 0)`
}

function leave(cue: Cue) {
  cues.delete(cue)
  const { svg, timeline } = cue
  timeline.kill()
  gsap.to(svg.firstElementChild, { opacity: 0, duration: 0.16, ease: 'power2.in', onComplete: () => svg.remove() })
  if (cues.size === 0) gsap.ticker.remove(watch)
}

/** A cada poucos quadros: o alvo ainda existe? mudou de lugar? já deu a hora? */
function watch(time: number) {
  if (++frame % 6) return
  for (const cue of cues) {
    if (!cue.target.isConnected || time > cue.until) leave(cue)
    else place(cue)
  }
}

function show(target: Element, draw: (stage: Element) => gsap.core.Timeline, { inset = 44, size = 1, hold = Infinity }: Options, delay = 0) {
  if (!layer?.isConnected) {
    layer = document.createElement('div')
    layer.className = 'k-cues'
    layer.setAttribute('aria-hidden', 'true')
    document.body.append(layer)
  }
  for (const cue of cues) if (cue.target === target) leave(cue)
  const { svg, stage } = sheet(size)
  const timeline = draw(stage)
  const cue: Cue = { target, svg, inset, until: gsap.ticker.time + delay + hold, timeline }
  place(cue)
  layer.append(svg)
  if (reduced()) {
    timeline.progress(1).pause()
    gsap.fromTo(stage, { opacity: 0 }, { opacity: 1, duration: 0.2, delay })
  } else if (delay) timeline.delay(delay).restart(true)
  if (cues.size === 0) gsap.ticker.add(watch)
  cues.add(cue)
}

function move(target: Element | null | undefined, id: string, frames: Keyframe[], timing: KeyframeAnimationOptions) {
  if (!target || typeof target.animate !== 'function' || reduced()) return
  for (const animation of target.getAnimations()) if (animation.id === id) animation.cancel()
  target.animate(frames, { id, ...timing })
}

/** A batida: a resposta cede um pouco no toque e volta. Usa `scale`, para não brigar com o transform dela. */
export function press(target: Element | null | undefined) {
  move(target, 'k-press', [{ scale: '1' }, { scale: '.975', offset: 0.14 }, { scale: '1.012', offset: 0.46 }, { scale: '.997', offset: 0.74 }, { scale: '1' }], { duration: 480, easing: 'ease-out' })
}

/** Dobra e volta, presa pela esquerda, como uma vara de bambu com peso na ponta. */
export function bend(target: Element | null | undefined) {
  if (!target) return
  const width = target.getBoundingClientRect().width || 300
  // The far end drops about 8 px whatever the width; the 4 px down keep the left end where it was.
  const angle = (Math.atan(8 / width) * 180) / Math.PI
  const at = (turn: number, y: number, offset: number): Keyframe => ({ rotate: `${(angle * turn).toFixed(3)}deg`, translate: `0 ${(y + 4 * turn).toFixed(2)}px`, offset, easing: 'ease-in-out' })
  move(target, 'k-bend', [at(0, 0, 0), at(1, 1, 0.13), at(-0.42, 0, 0.32), at(0.2, 0, 0.5), at(-0.05, 0, 0.62), at(0.16, 0.6, 0.72), at(0, 0, 1)], { duration: 760 })
}

/** Um convite: sobe de leve e pousa. */
export function lift(target: Element | null | undefined, seconds: number) {
  move(target, 'k-lift', [{ translate: '0 0' }, { translate: '0 -5px', offset: 0.32, easing: 'ease-in' }, { translate: '0 1px', offset: 0.62 }, { translate: '0 0' }], { duration: 460, delay: seconds * 1000, easing: 'ease-out' })
}

export function showRight(target: Element, streak: number, options: Options = {}) {
  if (!options.still) press(target)
  show(target, (stage) => growSprig(stage, streak), options)
}

export function showAlmost(target: Element, options: Options = {}) {
  press(target)
  show(target, growAlmost, options)
}

/** `answer`: onde estava a certa. `next`: o botão que segue. */
export function showWrong(target: Element, { answer, next, ...options }: Options & { answer?: Element | null; next?: Element | null } = {}) {
  if (!options.still) bend(target)
  show(target, (stage) => dropLeaf(stage), options)
  if (answer) {
    lift(answer, WRONG.again)
    show(answer, growBud, options, WRONG.again)
  } else lift(next, WRONG.again)
}

/** O sinal pequeno da Revisão, que se repete a cada poucos segundos. */
export function showBud(target: Element, options: Options = {}) {
  show(target, growBud, options)
}

export function showSignature(target: Element, options: Options = {}) {
  show(target, growSignature, { inset: 4, size: 0.8, ...options })
  lift(target, SIGNATURE.vo)
}
