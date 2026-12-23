'use client'
/* eslint-disable */
import { useEffect, useState } from 'react'
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const seen = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
/** f=rota~passo~passo,rota2 — passo: y500 rola, =css clica no seletor, t:texto escreve no último campo, w800 espera, ou o texto do botão. */
async function run(win: Window, steps: string[]) {
  const doc = win.document; let last: any = null
  await wait(1400)
  for (const step of steps) {
    if (/^y\d+$/.test(step)) { const goal = Number(step.slice(1)); for (let y = win.scrollY; y < goal;) { y = Math.min(goal, y + 320); win.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior }); await wait(80) } win.scrollTo({ top: goal, behavior: 'instant' as ScrollBehavior }); await wait(500); continue }
    if (/^w\d+$/.test(step)) { await wait(Number(step.slice(1))); continue }
    if (step.startsWith('t:')) { const set = Object.getOwnPropertyDescriptor(last.tagName === 'TEXTAREA' ? (win as any).HTMLTextAreaElement.prototype : (win as any).HTMLInputElement.prototype, 'value')!.set!; set.call(last, step.slice(2).replace(/\\n/g, '\n')); last.dispatchEvent(new (win as any).Event('input', { bubbles: true })); await wait(500); continue }
    const all = step.startsWith('=') ? [...doc.querySelectorAll(step.slice(1))] : [...doc.querySelectorAll('button, a, summary, [role=tab], label, input, textarea')].filter(e => `${e.textContent} ${e.getAttribute('aria-label') ?? ''} ${e.getAttribute('placeholder') ?? ''}`.toLowerCase().includes(step.toLowerCase()))
    last = all.find(seen); if (!last) { console.warn('passo sem alvo', step); continue }
    last.focus?.({ preventScroll: true })
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) last.dispatchEvent(new (win as any).PointerEvent(t, { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }))
    last.click(); await wait(900)
  }
}
export function Frames({ frames, w }: { frames: string[]; w: number }) {
  const [on, setOn] = useState(false)
  useEffect(() => { const t = setTimeout(() => setOn(true), 700); return () => clearTimeout(t) }, [])
  if (!on) return null
  return <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', gap: 10, background: '#888', padding: 6, boxSizing: 'border-box' }}>{frames.map((frame, k) => { const [route, ...steps] = frame.split('~'); return <iframe key={k} src={route} style={{ width: w, height: '100%', border: 0, flex: 'none', background: '#fff' }} onLoad={(e) => { const f = e.currentTarget as any; if (f.done) return; f.done = true; void run(f.contentWindow, steps) }} /> })}</div>
}
