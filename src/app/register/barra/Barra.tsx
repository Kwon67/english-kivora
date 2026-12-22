/* eslint-disable */
// @ts-nocheck
'use client'
/* TELA DE TESTE: imita a barra do Safari encolhendo. Dentro do quadro, svh/vh/lvh viram medidas fixas, dvh segue a altura do
   quadro e env(safe-area-inset-bottom) vai de 0 a 34 junto com a barra. ?l=/a|/b&play=1 */
import { useEffect, useRef, useState } from 'react'
const W = 402, SMALL = 716, BIG = 778
const wait = (ms) => new Promise(r => setTimeout(r, ms))
const units = (t) => t.replace(/env\(\s*safe-area-inset-bottom\s*(,[^()]*)?\)/g, 'var(--sab, 0px)')
  .replace(/(-?\d*\.?\d+)svh\b/g, (_, n) => `calc(${n} * ${SMALL / 100}px)`)
  .replace(/(-?\d*\.?\d+)(lvh|vh)\b/g, (_, n) => `calc(${n} * ${BIG / 100}px)`)
  .replace(/(-?\d*\.?\d+)dvh\b/g, (_, n) => `calc(${n} * var(--dvh))`)
export async function safari(f) {
  const d = f.contentDocument
  for (const link of [...d.querySelectorAll('link[rel=stylesheet]')]) {
    const href = link.href, t = await (await fetch(href)).text(), s = d.createElement('style')
    s.textContent = units(t).replace(/url\((?!["']?(?:data:|\/|https?:|#))["']?([^)"']+)["']?\)/g, (_, u) => `url(${new URL(u, href)})`)
    link.replaceWith(s)
  }
  for (const s of d.querySelectorAll('style')) if (/vh\b|safe-area/.test(s.textContent)) s.textContent = units(s.textContent)
  bar(f, true)
}
export function bar(f, shown) { const h = shown ? SMALL : BIG; f.style.height = h + 'px'; const r = f.contentDocument.documentElement.style; r.setProperty('--dvh', h / 100 + 'px'); r.setProperty('--sab', shown ? '0px' : '34px') }
const pinned = (el, w) => { for (let n = el; n; n = n.parentElement) { const p = w.getComputedStyle(n).position; if (p === 'fixed') return true } return false }
const spots = (f) => { const w = f.contentWindow, d = f.contentDocument, out = []; for (const el of d.querySelectorAll('main h1, main h2, main h3, main p, main button, main a, main input, main li, main svg')) { const r = el.getBoundingClientRect(); if (r.width > 0) out.push([el, r.top + w.scrollY, r.height]) } return out }
export function Barra() {
  const box = useRef(null), [log, setLog] = useState('medindo')
  useEffect(() => { let on = true; (async () => {
    const q = new URLSearchParams(location.search), lines = []
    for (const l of (q.get('l') ?? '/home').split('|')) {
      const f = document.createElement('iframe'); f.style.cssText = `width:${W}px;height:${SMALL}px;border:0;background:#fff`
      box.current.replaceChildren(f); f.src = l; await new Promise(r => { f.onload = r }); await wait(1200)
      const d = f.contentDocument, w = f.contentWindow
      await safari(f); await wait(Number(q.get('t') ?? 3200)); if (!on) return
      if (q.get('b')) { [...d.querySelectorAll('button')].find(b => b.textContent.includes(q.get('b')))?.click(); await wait(2600) }
      if (q.get('teclado')) { const v = w.visualViewport, o = Number(q.get('teclado')) - 1; Object.defineProperty(v, 'height', { get: () => SMALL - 300 }); Object.defineProperty(v, 'offsetTop', { get: () => o }); d.querySelector('main input').focus(); v.dispatchEvent(new Event('resize')); await wait(600); const c = d.querySelector('.tutor-composer').getBoundingClientRect(), i = d.querySelector('main input').getBoundingClientRect(); const g = document.createElement('i'); g.style.cssText = `position:fixed;left:8px;width:${W}px;top:${8 + o + SMALL - 300}px;height:${300 - o}px;background:#0006`; document.body.append(g); setLog(`${l}: visível de ${o} a ${o + SMALL - 300} | campo ${Math.round(i.top)}..${Math.round(i.bottom)} | caixa termina em ${Math.round(c.bottom)}`); return }
      const e = d.documentElement, over = e.scrollHeight - SMALL
      const last = Math.max(...[...d.querySelectorAll('main *')].filter(x => x.getClientRects().length && w.getComputedStyle(x).position !== 'fixed' && !x.children.length).map(x => x.getBoundingClientRect().bottom + w.scrollY))
      const a = spots(f); bar(f, false); await wait(900)
      const b = new Map(spots(f).map(x => [x[0], x])), moved = a.filter(x => b.has(x[0]) && (Math.abs(b.get(x[0])[1] - x[1]) > 1 || Math.abs(b.get(x[0])[2] - x[2]) > 1) && !pinned(x[0], w))
      const over2 = e.scrollHeight - BIG
      bar(f, true); await wait(300)
      lines.push(`${l}: rola ${over} px (barra cheia), ${over2} px (encolhida) | conteúdo termina em ${Math.round(last)} de ${SMALL} | pulam ${moved.length}${moved.length ? ': ' + moved.slice(0, 4).map(x => `${x[0].tagName.toLowerCase()} "${(x[0].textContent || x[0].getAttribute('aria-label') || '').trim().slice(0, 22)}" ${Math.round(b.get(x[0])[1] - x[1])}px`).join('; ') : ''}`)
      setLog(lines.join('\n'))
    }
    setLog(lines.join('\n') + '\nPRONTO')
  })().catch(e => setLog(String(e?.stack ?? e))); return () => { on = false } }, [])
  return <div style={{ display: 'flex', gap: 12, padding: 8, background: '#ddd', minHeight: '100vh' }}><div ref={box} style={{ flex: 'none', width: W }} /><pre id="saida" style={{ font: '12px/1.5 monospace', whiteSpace: 'pre-wrap', color: '#000', background: '#ddd' }}>{log}</pre></div>
}
