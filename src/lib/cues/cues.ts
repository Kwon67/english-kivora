import '@/features/explore/components/bamboo.css'
import { gsap } from '@/lib/gsap'
import { SIGNATURE, WRONG } from '@/lib/sound/score'
import { growSignature, sheet } from './sprig'

/**
 * O que se mexe quando a pessoa responde: a própria resposta, que cede, se dobra ou sobe de leve. Nada nasce nem cai por
 * cima da tela.
 *
 * Só o fim de uma sessão tem desenho: um broto (sprig.ts) na palavra marcada do título. Ele vive numa camada própria no fim
 * do body, ou da janela aberta (o recorde da Blitz), sem receber toque, e fica enquanto a palavra estiver na tela. Com menos movimento, aparece pronto.
 * Antes de nascer, ele mede o texto em volta para não cobrir nada (`findRoom`).
 */
type Options = {
  /** Distância da borda direita do alvo, em pixels. */
  inset?: number
  size?: number
  hold?: number
}
type Shape = { left: number; right: number; height: number }
type Room = { inset: number; size: number; /** Nasce no pé do alvo, não na borda de cima. */ inside: boolean; /** Espaço livre acima da resposta. */ above: number }
type Cue = { target: Element; layer: HTMLElement; svg: SVGSVGElement; room: Room; until: number; timeline: gsap.core.Timeline }

/** O quanto cada desenho ocupa em volta do ponto em que toca a resposta, em pixels no tamanho 1. */
const SPRIG: Shape = { left: 40, right: 43, height: 114 }
/** Onde o ✓ e o X ficam, a partir da borda direita da resposta. */
const MARK_INSET = 31

const cues = new Set<Cue>()
let frame = 0

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** Uma janela aberta por cima da página tem a própria camada: senão o desenho nasce atrás dela. */
const windowOf = (target: Element) => target.closest('[role="dialog"]')

function layerFor(target: Element) {
  const host = windowOf(target) ?? document.body
  const found = [...host.children].find((child): child is HTMLElement => child.classList.contains('k-cues'))
  if (found) return found
  const layer = document.createElement('div')
  layer.className = 'k-cues'
  layer.setAttribute('aria-hidden', 'true')
  host.append(layer)
  return layer
}

/** O texto em volta do alvo, linha por linha. Numa janela, só o dela. */
function textAround(target: Element) {
  const host = windowOf(target)
  const lines: DOMRect[] = []
  const range = document.createRange()
  for (const element of (host ?? document).querySelectorAll(host ? 'h1, h2, h3, p' : 'h1, h2, h3, main .gm-eyebrow, main [lang], main input, main textarea')) {
    if (element.contains(target) || target.contains(element)) continue
    // A etiqueta é uma pílula: conta a caixa dela, não só as letras.
    if (element.matches('input, textarea, .gm-eyebrow')) lines.push(element.getBoundingClientRect())
    else { range.selectNodeContents(element); lines.push(...range.getClientRects()) }
  }
  return lines.filter((line) => line.width > 0)
}

/** Até onde desce, acima de `box`, o texto que atravessa a faixa de `from` a `to`. Numa janela, a borda dela também conta. */
function textAbove(target: Element, box: DOMRect, from: number, to: number) {
  let lowest = (windowOf(target)?.getBoundingClientRect().top ?? -Infinity) + 8
  for (const line of textAround(target)) {
    if (line.right > from && line.left < to && line.top < box.top) lowest = Math.max(lowest, Math.min(line.bottom, box.top))
  }
  return lowest
}

/** Ao lado da palavra, no pé da linha, se sobrar espaço até a borda da tela. */
function roomBeside(target: Element, box: DOMRect, shape: Shape, size: number): Room | null {
  for (let fit = size; fit >= 0.5; fit -= 0.05) {
    let from = box.right + 6
    for (const line of textAround(target)) if (line.right > box.right && line.bottom > box.bottom - shape.height * fit && line.top < box.bottom) from = Math.max(from, line.right + 6)
    if (from + (shape.left + shape.right) * fit <= document.documentElement.clientWidth - 12) return { inset: box.right - from - shape.left * fit, size: fit, inside: true, above: 0 }
  }
  return null
}

/**
 * Em pé na borda, se couber. Se tem texto no caminho, vai para o lado da palavra. Sem lugar ali também, um alvo baixo o faz
 * nascer de dentro dele, e só crescer até o texto. Num painel alto, ou no título de uma janela, fica na borda, menor.
 */
function findRoom(target: Element, shape: Shape, inset: number, size: number): Room {
  const box = target.getBoundingClientRect()
  const x = box.right - inset
  const above = box.top - textAbove(target, box, x - shape.left * size, x + shape.right * size)
  if (above >= shape.height * size) return { inset, size, inside: false, above }
  if (windowOf(target)) return { inset, size: Math.max(0, Math.min(size, above / shape.height)), inside: false, above }
  if (box.height > 120) return { inset, size: Math.max(0.5, Math.min(size, above / shape.height)), inside: false, above }
  return roomBeside(target, box, shape, size) ?? { inset: MARK_INSET, size: Math.min(size, (box.height + Math.max(0, above) - 6) / shape.height), inside: true, above }
}

function place({ svg, target, room, layer }: Cue) {
  const box = target.getBoundingClientRect(), from = layer.getBoundingClientRect()
  svg.style.transform = `translate3d(${box.right - from.left - room.inset}px, ${(room.inside ? box.bottom - 2 : box.top) - from.top}px, 0)`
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

function show(target: Element, shape: Shape, draw: (stage: Element, room: Room) => gsap.core.Timeline, { inset = 44, size = 1, hold = Infinity }: Options, delay = 0) {
  const layer = layerFor(target)
  for (const cue of cues) if (cue.target === target) leave(cue)
  const room = findRoom(target, shape, inset, size)
  const { svg, stage } = sheet(room.size)
  const timeline = draw(stage, room)
  const cue: Cue = { target, layer, svg, room, until: gsap.ticker.time + delay + hold, timeline }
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

/** `answer`: onde estava a certa. `next`: o botão que segue. */
export function showWrong(target: Element, { answer, next }: { answer?: Element | null; next?: Element | null } = {}) {
  bend(target)
  lift(answer ?? next, WRONG.again)
}

export function showSignature(target: Element, options: Options = {}) {
  show(target, SPRIG, growSignature, { inset: 4, size: 0.8, ...options })
  lift(target, SIGNATURE.vo)
}
