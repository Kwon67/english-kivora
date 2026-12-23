import { HEIGHT, WIDTH } from './view'

/**
 * The moving parts of the clock, each on a small canvas of its own over the still drawing. The SVG is painted once and
 * never touched again: moving its parts re-styled about a thousand shapes at every answer and repainted all of them at
 * every frame, which is what made the clock hitch on phones.
 */

export type Box = { x: number; y: number; w: number; h: number }
export type Layer = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; box: Box; key: string; px: number; paint: (ctx: CanvasRenderingContext2D, px: number) => void }

type Ink = { path: Path2D; fill: string | null; stroke: string | null; width: number; alpha: number; tint: boolean }
export type Sprite = Ink[]

const paintOf = (value: string) => (value === 'none' || value === 'rgba(0, 0, 0, 0)' || value === 'transparent' ? null : value)

/** Reads a group of the server's drawing once, colours included, so the canvas draws the very same shapes. */
export function spriteOf(group: Element, tint?: string): Sprite {
  const inks: Sprite = []
  group.querySelectorAll<SVGPathElement | SVGCircleElement>('path, circle').forEach(node => {
    if (node.classList.contains('clock-hit') || node.closest('defs')) return
    const style = getComputedStyle(node)
    const fill = paintOf(style.fill)
    const stroke = paintOf(style.stroke)
    if (!fill && !stroke) return
    let path: Path2D
    if (node.tagName === 'circle') {
      path = new Path2D()
      path.arc(Number(node.getAttribute('cx')), Number(node.getAttribute('cy')), Number(node.getAttribute('r')), 0, Math.PI * 2)
    } else path = new Path2D(node.getAttribute('d') ?? '')
    inks.push({ path, fill, stroke, width: parseFloat(style.strokeWidth) || 0, alpha: Number(style.opacity), tint: tint != null && node.matches(tint) })
  })
  return inks
}

/** `px` is one CSS pixel in drawing units: strokes keep their width on screen at every size, as in the SVG. */
export function drawSprite(ctx: CanvasRenderingContext2D, sprite: Sprite, px: number, tint?: string) {
  for (const ink of sprite) {
    ctx.globalAlpha = ink.alpha
    if (ink.fill) { ctx.fillStyle = ink.tint && tint ? tint : ink.fill; ctx.fill(ink.path) }
    if (ink.stroke) { ctx.strokeStyle = ink.stroke; ctx.lineWidth = ink.width * px; ctx.stroke(ink.path) }
  }
  ctx.globalAlpha = 1
}

export const boxOf = (nodes: SVGGraphicsElement[], grow: Partial<Record<'top' | 'bottom' | 'all', number>> = {}): Box => {
  const boxes = nodes.map(node => node.getBBox())
  const all = grow.all ?? 3
  const x = Math.min(...boxes.map(b => b.x)) - all
  const y = Math.min(...boxes.map(b => b.y)) - all - (grow.top ?? 0)
  return {
    x, y,
    w: Math.max(...boxes.map(b => b.x + b.width)) + all - x,
    h: Math.max(...boxes.map(b => b.y + b.height)) + all + (grow.bottom ?? 0) - y,
  }
}

export function createStage(host: HTMLElement) {
  const layers: Layer[] = []
  const add = (box: Box, paint: Layer['paint']) => {
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    const layer: Layer = { canvas, ctx, box, key: '', px: 1, paint }
    host.append(canvas)
    layers.push(layer)
    return layer
  }
  /** Backing stores sit on whole device pixels, or the browser would resample and blur every line. */
  const resize = () => {
    const width = host.clientWidth
    if (!width) return
    const dpr = Math.min(3, window.devicePixelRatio || 1)
    const scale = width / WIDTH
    for (const layer of layers) {
      const { canvas, ctx, box } = layer
      const left = Math.floor(box.x * scale * dpr)
      const top = Math.floor(box.y * scale * dpr)
      const w = Math.ceil((box.x + box.w) * scale * dpr) - left
      const h = Math.ceil((box.y + box.h) * scale * dpr) - top
      if (canvas.width !== w) canvas.width = w
      if (canvas.height !== h) canvas.height = h
      canvas.style.cssText = `left:${left / dpr}px;top:${top / dpr}px;width:${w / dpr}px;height:${h / dpr}px`
      ctx.setTransform(scale * dpr, 0, 0, scale * dpr, -left, -top)
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      layer.px = 1 / scale
      layer.key = ''
    }
  }
  /** Repaints a layer only when what it shows changed. */
  const show = (layer: Layer | null, key: string) => {
    if (!layer || layer.key === key) return
    layer.key = key
    const { ctx, box } = layer
    ctx.clearRect(box.x - 2, box.y - 2, box.w + 4, box.h + 4)
    layer.paint(ctx, layer.px)
  }
  return { add, resize, show, forget: () => layers.forEach(layer => { layer.key = '' }), clear: () => layers.forEach(layer => layer.canvas.remove()) }
}

export const viewBoxHeight = HEIGHT

type Rgb = [number, number, number]
const parse = (color: string): Rgb => {
  const hex = color.trim().match(/^#([0-9a-f]{6})$/i)
  if (hex) return [0, 2, 4].map(at => parseInt(hex[1]!.slice(at, at + 2), 16)) as Rgb
  const parts = color.match(/[\d.]+/g)?.map(Number) ?? []
  return [parts[0] ?? 0, parts[1] ?? 0, parts[2] ?? 0]
}
export const mixer = (from: string, to: string) => {
  const a = parse(from)
  const b = parse(to)
  return (t: number) => `rgb(${a.map((value, i) => Math.round(value + (b[i]! - value) * Math.min(1, Math.max(0, t)))).join(' ')})`
}
