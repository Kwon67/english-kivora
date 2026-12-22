/* eslint-disable */
// @ts-nocheck
'use client'
import { useEffect, useRef, useState } from 'react'
const wait = (ms) => new Promise(r => setTimeout(r, ms))
const op = (el, stop) => { let o = 1; for (let n = el; n && n !== stop; n = n.parentElement) { const c = n.ownerDocument.defaultView.getComputedStyle(n); if (c.visibility === 'hidden' || c.display === 'none') return 0; o *= Number(c.opacity) } return o }
function Medir({ q }) {
  const f = useRef(null); const [out, setOut] = useState('medindo')
  useEffect(() => { let dead = false; (async () => {
    await wait(5000); const w = f.current.contentWindow, d = w.document, slow = Number(q.lento ?? 0), lines = []
    let long = []; try { new w.PerformanceObserver(l => l.getEntries().forEach(e => long.push(Math.round(e.duration)))).observe({ entryTypes: ['longtask'] }) } catch {}
    const card = () => d.querySelector('.rv-card[data-state="active"]')
    const sample = async (ms, read) => { const t0 = w.performance.now(), rows = []; await new Promise(done => { const tick = () => { const t = w.performance.now() - t0; rows.push({ t: Math.round(t), ...read() }); if (slow) { const e = w.performance.now() + slow; while (w.performance.now() < e); } t < ms ? w.requestAnimationFrame(tick) : done() }; w.requestAnimationFrame(tick) }); return rows }
    lines.push(`tela ${w.innerWidth}x${w.innerHeight} · página ${d.documentElement.scrollHeight} · menu ${d.querySelector('.workspace-navigation')?.offsetHeight ?? 0} · barra ${d.querySelector('.workspace-navigation-dock')?.offsetHeight ?? 0}`)
    for (let i = 0; i < Number(q.n ?? 6) && !dead; i++) {
      const c = card(); if (!c) { lines.push('fim'); break }
      const b = c.querySelector('.gm-review-reveal'), br = b.getBoundingClientRect(), y0 = w.scrollY; long = []
      const h0 = c.getBoundingClientRect(); b.click()
      const rows = await sample(900, () => { const s = c.querySelector('.rv-sheet'), p = c.querySelector('.rv-words'), last = p.lastElementChild, g = [...c.querySelectorAll('.gm-grades button')]; return { so: op(s, c), sy: s.getBoundingClientRect().top, wo: op(last, c), wy: last.getBoundingClientRect().top, go: g.map(x => op(x, c)), gy: g.map(x => x.getBoundingClientRect().top), y: w.scrollY } })
      const end = rows.at(-1), g = [...c.querySelectorAll('.gm-grades button')].map(x => x.getBoundingClientRect())
      const first = (t) => rows.find(t)?.t ?? '-'
      lines.push(`${i + 1} "${c.querySelector('.gm-prompt')?.textContent}" botão até ${Math.round(br.bottom)} | texto visível ${first(r => r.wo > .5)} ms, no lugar ${first(r => Math.abs(r.wy - end.wy) < 3)} ms | caixa vazia em ${rows.filter(r => r.so > .3 && r.wo < .3).length} quadros | posições do texto ${new Set(rows.map(r => Math.round(r.wy))).size} | botões visíveis ${[0,1,2,3].map(k => first(r => r.go[k] > .5)).join('/')} no lugar ${[0,1,2,3].map(k => rows.find((r, x) => rows.slice(x).every(z => Math.abs(z.gy[k] - end.gy[k]) < 2))?.t).join('/')} | notas até ${Math.round(Math.max(...g.map(r => r.bottom)))} de ${w.innerHeight} | cartão ${Math.round(h0.top)}..${Math.round(h0.bottom)} → ${Math.round(c.getBoundingClientRect().top)}..${Math.round(c.getBoundingClientRect().bottom)} | rolagem ${y0}→${w.scrollY} | quadros ${rows.length} maior ${Math.max(...rows.slice(1).map((r, k) => r.t - rows[k].t))} ms | tarefas longas ${long.join(',') || 'nenhuma'}`)
      long = []; const gb = c.querySelectorAll('.gm-grades button')[i % 4]; if (q.rolar && i === 0) w.scrollTo({ top: 260, behavior: 'instant' }); const yr = w.scrollY; gb.click()
      const r2 = await sample(620, () => { const n = card(); const r = n?.getBoundingClientRect(); return { n: n !== c, top: r?.top, w: r?.width, y: w.scrollY } })
      lines.push(`   nota ${i % 4 + 1}: próxima na tela ${r2.find(r => r.n)?.t} ms | cartão termina em ${Math.round(r2.at(-1).top)} largura ${Math.round(r2.at(-1).w)} | rolagem ${yr}→${w.scrollY} | saindo ainda ${d.querySelectorAll('[data-state=leaving]').length} | tarefas longas ${long.join(',') || 'nenhuma'}`)
      setOut(lines.join('\n'))
    }
    setOut(lines.concat('PRONTO').join('\n'))
  })(); return () => { dead = true } }, [])
  return <div style={{ display: 'flex', gap: 12, background: '#ddd', color: '#111', padding: 8, height: '100vh', boxSizing: 'border-box' }}><iframe ref={f} src={q.u ?? '/review'} style={{ width: Number(q.w ?? 402), height: Number(q.h ?? 728), border: 0, flex: 'none', background: '#fff' }} /><pre id="saida" style={{ font: '12px/1.5 monospace', whiteSpace: 'pre-wrap', margin: 0 }}>{out}</pre></div>
}
/** Quadros parados de um roteiro: cada iframe avança num relógio próprio, com as animações pausadas no instante certo. */
function Quadros({ q }) {
  const refs = useRef([]); const n = Number(q.k ?? 4), W = Number(q.w ?? 402), H = Number(q.h ?? 728), fps = Number(q.fps ?? 30)
  const [at, setAt] = useState(-1); const [dots, setDots] = useState([]); const st = useRef([])
  const plano = (q.plano ?? 'm500,g900.2,m1900,g2700.3').split(',').map(x => ({ m: x[0], t: Number(x.slice(1).split('.')[0]), g: Number(x.split('.')[1] ?? 0) }))
  const go = async (win, s, T) => {
    const d = win.document
    const settle = () => { for (const a of d.getAnimations()) { if (!s.start.has(a)) { s.start.set(a, s.T) } a.pause(); const t = s.T - s.start.get(a); const end = a.effect.getComputedTiming().endTime; if (t >= end && Number.isFinite(end)) { try { a.finish() } catch {} } else a.currentTime = t } }
    const steps = [...plano.filter(p => p.t > s.T && p.t <= T).map(p => ({ t: p.t, run: () => { const c = d.querySelector('.rv-card[data-state="active"]'); const b = p.m === 'm' ? c.querySelector('.gm-review-reveal') : c.querySelectorAll('.gm-grades button')[p.g]; const r = b.getBoundingClientRect(); s.dot = { t: p.t, x: r.left + r.width / 2, y: r.top + r.height / 2 }; b.click() } }))]
    for (;;) {
      const due = [...steps.filter(x => !x.done), ...s.timers.filter(x => !x.done && x.t <= T)].sort((a, b) => a.t - b.t)[0]
      if (!due) break
      due.done = true; s.T = due.t; settle(); due.run(); await wait(60); settle()
    }
    s.T = T; settle(); await wait(30); settle()
  }
  const passo = async (v) => {
    await Promise.all(refs.current.map(async (fr, i) => { const win = fr.contentWindow; let s = st.current[i]
      if (!s) { s = st.current[i] = { T: 0, start: new Map(), timers: [] }; const real = win.setTimeout.bind(win); win.setTimeout = (fn, ms = 0, ...a) => ms >= 150 ? (s.timers.push({ t: s.T + ms, run: () => fn(...a) }), 0) : real(fn, ms, ...a); win.document.getAnimations().forEach(a => { try { a.finish() } catch {} }) }
      await go(win, s, (v * n + i) * 1000 / fps + Number(q.de ?? 0)) }))
    setDots(refs.current.map((_, i) => { const s = st.current[i], x = s.dot; return x && s.T - x.t < 260 && s.T >= x.t - 1 ? { ...x, o: 1 - (s.T - x.t) / 260 } : null })); setAt(v)
  }
  useEffect(() => { let busy = false; const k = async (e) => { if (e.key !== 'n' || busy) return; busy = true; await passo(atRef.current + 1); busy = false }; addEventListener('keydown', k); const t = setTimeout(() => refs.current.forEach(f => f.contentWindow.addEventListener('keydown', k)), 5000); return () => { removeEventListener('keydown', k); clearTimeout(t) } }, [])
  const atRef = useRef(-1); atRef.current = at
  return <div style={{ display: 'flex', background: '#888', height: '100vh' }}>{Array.from({ length: n }, (_, i) => <div key={i} style={{ position: 'relative', width: W, height: H, flex: 'none', overflow: 'hidden' }}><iframe ref={e => { refs.current[i] = e }} src={q.u ?? '/review'} style={{ width: W, height: H, border: 0 }} />{dots[i] ? <i style={{ position: 'absolute', left: dots[i].x - 24, top: dots[i].y - 24, width: 48, height: 48, borderRadius: '50%', background: 'rgb(20 24 16 / .28)', opacity: dots[i].o }} /> : null}</div>)}<b id="passo" style={{ position: 'fixed', right: 4, bottom: 4, background: '#fff', color: '#000', padding: 4 }}>{at}</b></div>
}
/** O que precisa ser tocado cabe na tela, sem barra por cima? */
function Cabe({ q }) {
  const [out, setOut] = useState([]); const [i, setI] = useState(0); const f = useRef(null); const lista = (q.l ?? '').split('|')
  useEffect(() => { if (i >= lista.length) return; const id = setTimeout(() => { const w = f.current.contentWindow, d = w.document
    const vis = [...d.querySelectorAll('.kx-go,.kx-grades button,.kx-answer,.kx-pair,.kx-word,.speech-actions .g-pill,.speech-mic,.gm-grades button,.gm-review-reveal,.gm-choice,.gm-play .g-pill,.gm-exam .g-pill,.gm-quiz .g-pill,.gm-actions .g-pill,button[type=submit]')].filter(e => op(e, null) > .05 && e.offsetHeight && !e.closest('[inert]'))
    const dock = d.querySelector('.workspace-navigation-dock'); const dr = dock?.offsetHeight ? dock.getBoundingClientRect().top : w.innerHeight
    const fora = vis.filter(e => e.getBoundingClientRect().bottom > dr + 1).map(e => `${(e.textContent || e.getAttribute('aria-label') || e.className).trim().slice(0, 22)}@${Math.round(e.getBoundingClientRect().bottom)}`)
    setOut(o => [...o, `${fora.length ? 'NÃO' : 'ok '} ${lista[i]}  tela ${w.innerHeight} barra ${dock?.offsetHeight ? Math.round(dr) : 'fora'} página ${d.documentElement.scrollHeight} rolou ${Math.round(w.scrollY)} toques ${vis.length} ${fora.join(' ; ')}`]); setI(i + 1) }, Number(q.t ?? 4200)); return () => clearTimeout(id) }, [i])
  return <div style={{ display: 'flex', gap: 12, background: '#ddd', color: '#111', padding: 8, height: '100vh', boxSizing: 'border-box' }}>{i < lista.length ? <iframe key={i} ref={f} src={lista[i]} style={{ width: Number(q.w ?? 402), height: Number(q.h ?? 728), border: 0, flex: 'none', background: '#fff' }} /> : <b>PRONTO</b>}<pre id="saida" style={{ font: '12px/1.5 monospace', whiteSpace: 'pre-wrap', margin: 0 }}>{out.join('\n')}</pre></div>
}
export function Toque({ q }) { const [on, setOn] = useState(false); useEffect(() => { sessionStorage.clear(); setOn(true) }, []); if (!on) return null; return q.modo === 'quadros' ? <Quadros q={q} /> : q.modo === 'cabe' ? <Cabe q={q} /> : <Medir q={q} /> }
