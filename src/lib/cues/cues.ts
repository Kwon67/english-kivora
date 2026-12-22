import '@/features/explore/components/bamboo.css'
import { gsap } from '@/lib/gsap'
import { SIGNATURE, WRONG } from '@/lib/sound/score'
import { dropLeaf, growAlmost, growBud, growSignature, growSprig, sheet } from './sprig'

/**
 * Leva os brotos e as folhas (sprig.ts) para a resposta certa da tela. Eles vivem numa camada própria no fim do body, por
 * cima de tudo e sem receber toque: nenhuma tela muda de tamanho por causa deles e nenhum botão espera por eles.
 *
 * Um broto fica enquanto a resposta dele estiver na tela, ou `hold` segundos quando ela continua lá depois.
 * Com menos movimento, o broto aparece pronto e a resposta não se dobra.
 *
 * Nada disso cobre a frase que a pessoa está lendo: antes de nascer, o broto mede o texto em volta (`findRoom`).
 */
type Options = {
  /** Distância da borda direita do alvo, em pixels. */
  inset?: number
  size?: number
  hold?: number
  /** O alvo não reage: é só o lugar. */
  still?: boolean
}
type Shape = { left: number; right: number; height: number }
type Room = { inset: number; size: number; /** Nasce de dentro da resposta, no lugar do ✓. */ inside: boolean; /** Espaço livre acima da resposta. */ above: number }
type Cue = { target: Element; svg: SVGSVGElement; room: Room; until: number; timeline: gsap.core.Timeline }

/** O quanto cada desenho ocupa em volta do ponto em que toca a resposta, em pixels no tamanho 1. */
const SPRIG: Shape = { left: 40, right: 43, height: 114 }
const BUD: Shape = { left: 29, right: 29, height: 40 }
const LEAF: Shape = { left: 36, right: 36, height: 84 }
/** Onde o ✓ e o X ficam, a partir da borda direita da resposta. */
const MARK_INSET = 31

const cues = new Set<Cue>()
let layer: HTMLElement | null = null
let frame = 0

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Até onde desce, acima de `box`, o texto que atravessa a faixa de `from` a `to`. */
function textAbove(target: Element, box: DOMRect, from: number, to: number) {
  let lowest = -Infinity
  const range = document.createRange()
  for (const element of document.querySelectorAll('h1, h2, h3, main [lang], main input, main textarea')) {
    if (element.contains(target) || target.contains(element)) continue
    range.selectNodeContents(element)
    for (const line of element.matches('input, textarea') ? [element.getBoundingClientRect()] : range.getClientRects()) {
      if (line.width > 0 && line.right > from && line.left < to && line.top < box.top) lowest = Math.max(lowest, Math.min(line.bottom, box.top))
    }
  }
  return lowest
}

/**
 * Em pé na borda, se couber. Se tem texto no caminho e a resposta é baixa, como uma alternativa, ele nasce de dentro dela,
 * no lugar do ✓, e só cresce até o texto. Num painel alto fica na borda, menor.
 */
function findRoom(target: Element, shape: Shape, inset: number, size: number): Room {
  const box = target.getBoundingClientRect()
  const x = box.right - inset
  const above = box.top - textAbove(target, box, x - shape.left * size, x + shape.right * size)
  if (above >= shape.height * size) return { inset, size, inside: false, above }
  if (box.height > 120) return { inset, size: Math.max(0.5, Math.min(size, above / shape.height)), inside: false, above }
  return { inset: MARK_INSET, size: Math.min(size, (box.height + Math.max(0, above) - 6) / shape.height), inside: true, above }
}

function place({ svg, target, room }: Cue) {
  const box = target.getBoundingClientRect()
  svg.style.transform = `translate3d(${box.right + window.scrollX - room.inset}px, ${(room.inside ? box.bottom - 2 : box.top) + window.scrollY}px, 0)`
}

function leave(cue: Cue) {
  cues.delete(cue)
  const { svg, timeline, target } = cue
  timeline.kill()
  target.removeAttribute('data-sprouted')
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

function show(target: Element, shape: Shape, draw: (stage: Element, room: Room) => gsap.core.Timeline, { inset = 44, size = 1, hold = Infinity }: Options, delay = 0) {
  if (!layer?.isConnected) {
    layer = document.createElement('div')
    layer.className = 'k-cues'
    layer.setAttribute('aria-hidden', 'true')
    document.body.append(layer)
  }
  for (const cue of cues) if (cue.target === target) leave(cue)
  const room = findRoom(target, shape, inset, size)
  // Uma folha que cai pousa sempre na borda; ela só cai de mais baixo.
  if (shape === LEAF) Object.assign(room, { inset, size, inside: false })
  const { svg, stage } = sheet(room.size)
  const timeline = draw(stage, room)
  const cue: Cue = { target, svg, room, until: gsap.ticker.time + delay + hold, timeline }
  place(cue)
  if (room.inside) timeline.call(() => { if (target.isConnected) target.setAttribute('data-sprouted', '') }, undefined, 0.01)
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
  show(target, SPRIG, (stage) => growSprig(stage, streak), options)
}

export function showAlmost(target: Element, options: Options = {}) {
  press(target)
  show(target, SPRIG, growAlmost, options)
}

/** `answer`: onde estava a certa. `next`: o botão que segue. */
export function showWrong(target: Element, { answer, next, ...options }: Options & { answer?: Element | null; next?: Element | null } = {}) {
  if (!options.still) bend(target)
  show(target, LEAF, (stage, { above, size }) => dropLeaf(stage, Math.max(24, Math.min(74, above / size - 10))), options)
  if (answer) {
    lift(answer, WRONG.again)
    show(answer, BUD, growBud, options, WRONG.again)
  } else lift(next, WRONG.again)
}

/** O sinal pequeno da Revisão, que se repete a cada poucos segundos. */
export function showBud(target: Element, options: Options = {}) {
  show(target, BUD, growBud, options)
}

export function showSignature(target: Element, options: Options = {}) {
  show(target, SPRIG, growSignature, { inset: 4, size: 0.8, ...options })
  lift(target, SIGNATURE.vo)
}
