'use client'
/* eslint-disable */
import { useEffect, useState } from 'react'
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
const seen = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
/** f=rota~passo~passo,rota2 — passo: y500 rola, =css clica no seletor, t:texto escreve no último campo, w800 espera, ou o texto do botão. */
let KNOWN: string[][] = []
let note: (line: string) => void = () => {}
const inView = (win: any, el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 }
/** Mede a tela: sobra na horizontal, rolagem na vertical, botão com texto cortado. */
function measure(win: any, tag: string) {
  const doc = win.document, W = doc.documentElement.clientWidth, H = win.innerHeight, bad: string[] = []
  const root = doc.querySelector('main') ?? doc.body
  for (const el of root.querySelectorAll('*')) {
    if (el.closest('svg') || el.closest('[aria-hidden=true]') || el.closest('.sr-only') || !inView(win, el)) continue
    const r = el.getBoundingClientRect()
    if (r.right > W + 1 || r.left < -1) bad.push(`fora:${el.tagName}.${String(el.className).slice(0, 24)}(${Math.round(r.left)}..${Math.round(r.right)})`)
    if (el.matches('button, a') && el.scrollWidth > el.clientWidth + 1 && win.getComputedStyle(el).display !== 'inline') bad.push(`corta:${el.textContent.slice(0, 24)}(${el.scrollWidth}>${el.clientWidth})`)
  }
  const go = root.querySelector('.kx-go, .g-pill'); const low = go ? Math.round(go.getBoundingClientRect().bottom) : 0
  note(`${W}x${H} ${tag} | rola ${doc.documentElement.scrollHeight - H} | x ${doc.documentElement.scrollWidth - W} | botao ${low} | y ${Math.round(win.scrollY)} ${bad.slice(0, 4).join(' ')}`)
}
const props = (el: any) => { let f = el[Object.keys(el).find(k => k.startsWith('__reactFiber$'))!]; while (f) { const p = f.memoizedProps; if (p?.card?.english_phrase) return [p.card.english_phrase, p.card.portuguese_translation]; if (p?.phrase?.english) return [p.phrase.english, p.phrase.portuguese]; f = f.return } return ['', ''] }
const type = (win: any, el: any, text: string) => { Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value')!.set!.call(el, text); el.dispatchEvent(new win.Event('input', { bubbles: true })) }
/** Joga um passo da sessão. right=false erra de propósito. Devolve o nome do que apareceu. */
async function play(win: any, right: boolean, look: boolean) {
  const doc = win.document, stage = doc.querySelector('.gm-play-stage'); if (!stage) return 'fim'
  const frames: number[] = []; let on = true, prev = win.performance.now(); const tick = (t: number) => { frames.push(t - prev); prev = t; if (on) win.requestAnimationFrame(tick) }; win.requestAnimationFrame(tick)
  const kx = stage.querySelector('.kx') ?? stage.firstElementChild
  const go = () => stage.querySelector('.kx-go')
  let kind = '?'
  const [en, pt] = props(stage.querySelector('.kx, .speech-record, h2')!)
  const text = (e: any) => e.textContent.trim()
  if (stage.querySelector('[data-testid=continuous-meet]')) { kind = 'nova'; measure(win, `nova "${en}"`); go().click(); await wait(420) }
  else if (stage.querySelector('.kx-answers')) { kind = 'escolha'; measure(win, `escolha "${en}"`); const all = [...stage.querySelectorAll('.kx-answer')] as any[]; const ok = all.find(b => text(b).startsWith(pt)); (right ? ok : all.find(b => b !== ok)).click(); await wait(80); go()?.click(); await wait(250); measure(win, 'escolha respondida'); await wait(right ? 900 : 1500) }
  else if (stage.querySelector('[data-testid=continuous-cloze]')) { kind = 'completar'; measure(win, `completar "${en}"`); const parts = [...stage.querySelector('.kx-cloze').childNodes].filter((n: any) => n.nodeType === 3).map((n: any) => n.textContent.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); const gaps = stage.querySelectorAll('.kx-gap').length; while (parts.length < gaps + 1) parts.push(''); const src = en.startsWith(stage.querySelector('.kx-cloze').firstChild.textContent) ? parts : ['', ...parts]; const hit = en.match(new RegExp('^' + src.slice(0, gaps + 1).join('(.+?)') + '$')); for (const w of (hit?.slice(1) ?? [])) { const b = ([...stage.querySelectorAll('.kx-word:not(:disabled)')] as any[]).filter(x => right ? text(x).toLowerCase() === w.toLowerCase() : text(x).toLowerCase() !== w.toLowerCase())[0]; b?.click(); await wait(120) } measure(win, 'completar cheio'); if (go()?.disabled) for (const b of [...stage.querySelectorAll('.kx-word:not(:disabled)')] as any[]) { if (!go().disabled) break; b.click(); await wait(80) } go().click(); await wait(500) }
  else if (stage.querySelector('.kx-line')) { kind = 'montar'; measure(win, `montar "${en}"`); const words = en.split(/\s+/); for (const w of (right ? words : [...words].reverse())) { const free = [...stage.querySelectorAll('.kx-words .kx-word')] as any[]; const clean = (x: string) => x.toLowerCase().replace(/[^a-z']/g, ''); (free.find(b => clean(text(b)) === clean(w)) ?? free[0])?.click(); await wait(90) } for (let k = 0; k < 12 && go()?.disabled; k++) { (stage.querySelector('.kx-words .kx-word') as any)?.click(); await wait(60) } measure(win, 'montar cheio'); go().click(); await wait(500) }
  else if (stage.querySelector('.kx-field')) { kind = stage.querySelector('[data-testid=listening-input]') ? 'ouvir' : text(stage.querySelector('.kx-instruction')).includes('inglês') ? 'ingles' : 'sentido'; measure(win, `${kind} "${en}"`); type(win, stage.querySelector('.kx-field'), right ? (kind === 'sentido' ? pt : en) : 'banana azul'); await wait(120); go().click(); await wait(500) }
  else if (stage.querySelector('.speech-record')) { kind = 'falar'; measure(win, `falar "${en}"`); await say(win, right ? 'certo' : 'pedaco'); if (look) { on = false; return kind } const all = [...stage.querySelectorAll('.speech-actions button, .speech-result button')] as any[]; (right ? all[0] : all[1])?.click(); await wait(500) }
  if (kind !== 'nova' && kind !== 'escolha' && kind !== 'falar') { const next = stage.querySelector('.g-pill'); measure(win, `resultado ${right ? 'certo' : 'errado'} de ${kind}`); if (look) { on = false; return kind } next?.click(); await wait(420) }
  on = false; note(`   quadros: pior ${Math.round(Math.max(...frames.slice(1)))}ms, acima de 34ms: ${frames.slice(1).filter(f => f > 34).length} de ${frames.length}`)
  return kind
}
/** Microfone de mentira: "ouve" a frase do jeito que o teste pede. */
class Ear { lang=''; continuous=false; interimResults=true; maxAlternatives=1; onstart:any=null; onaudiostart:any=null; onspeechstart:any=null; onresult:any=null; onerror:any=null; onend:any=null; t:any[]=[]; live=false
  win:any; constructor(win:any){this.win=win}
  start(){ const say=this.win.__say as string; this.live=true; const at=(ms:number,f:()=>void)=>this.t.push(setTimeout(()=>{if(this.live)f()},ms)); if(say==='!'){at(200,()=>{this.live=false;this.onerror?.({error:'not-allowed'});this.onend?.()});return}
    at(120,()=>this.onstart?.()); at(200,()=>this.onaudiostart?.()); const words=say.split(' '); words.forEach((_:string,i:number)=>at(700+i*160,()=>this.onresult?.({results:[Object.assign([{transcript:words.slice(0,i+1).join(' ')}],{isFinal:i===words.length-1})]}))) }
  stop(){ if(!this.live)return; setTimeout(()=>{ if(!this.live)return; this.live=false; this.onend?.() },120) } abort(){this.live=false} }
async function say(win: any, how: string) {
  const doc = win.document, en = props(doc.querySelector('.speech-record')!)[0].replace(/[.!?,]/g, '')
  const words = en.split(' '); win.__say = how === 'certo' ? en : how === 'bloqueado' ? '!' : words.length > 1 ? words.slice(0, -1).join(' ') : 'banana'
  doc.querySelector('.speech-mic').click(); await wait(500); measure(win, 'falar ouvindo'); for (let k = 0; k < 80 && !doc.querySelector('.speech-result') && doc.querySelector('.speech-record'); k++) await wait(100); await wait(1100); measure(win, `falar ${how}`)
}
async function run(win: Window, steps: string[]) {
  const doc = win.document; let last: any = null
  ;(win as any).SpeechRecognition = (win as any).webkitSpeechRecognition = class { constructor() { return new Ear(win) } }
  await wait(1400)
  for (const step of steps) {
    if (step === 'mede') { measure(win, win.location.pathname); continue }
    /* certo:5 acerta cinco passos; errado:1 erra um; ate:montar joga até aparecer; ver para no resultado; rodada joga até o fim */
    if (/^(certo|errado):\d+$/.test(step)) { const [how, n] = step.split(':'); for (let k = 0; k < Number(n); k++) await play(win, how === 'certo', false); continue }
    if (step === 'ver' || step === 'vererro') { await play(win, step === 'ver', true); continue }
    if (step.startsWith('fala:')) { await say(win, step.slice(5)); continue }
    if (step.startsWith('ate:')) { const want = step.slice(4); for (let k = 0; k < 60; k++) { const st = doc.querySelector('.gm-play-stage'); if (!st) { const c = doc.querySelector('[data-testid=continuous-next]') as any; if (!c) break; c.click(); await wait(900); continue } const now = st.querySelector('[data-testid=continuous-meet]') ? 'nova' : st.querySelector('.kx-answers') ? 'escolha' : st.querySelector('[data-testid=continuous-cloze]') ? 'completar' : st.querySelector('.kx-line') ? 'montar' : st.querySelector('[data-testid=listening-input]') ? 'ouvir' : st.querySelector('.speech-record') ? 'falar' : st.querySelector('.kx-instruction')?.textContent?.includes('inglês') ? 'ingles' : 'sentido'; if (now === want) break; await play(win, true, false) } continue }
    if (/^rodada\d*$/.test(step)) { const miss = Number(step.slice(6) || 0); let k = 0; while (doc.querySelector('.gm-play-stage') && k < 30) { k++; await play(win, !(miss && k % miss === 0), false) } await wait(700); measure(win, 'fim da rodada'); continue }
    if (/^y\d+$/.test(step)) { const goal = Number(step.slice(1)); for (let y = win.scrollY; y < goal;) { y = Math.min(goal, y + 320); win.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior }); await wait(80) } win.scrollTo({ top: goal, behavior: 'instant' as ScrollBehavior }); await wait(500); continue }
    if (/^w\d+$/.test(step)) { await wait(Number(step.slice(1))); continue }
    if (step.startsWith('t:')) { const set = Object.getOwnPropertyDescriptor(last.tagName === 'TEXTAREA' ? (win as any).HTMLTextAreaElement.prototype : (win as any).HTMLInputElement.prototype, 'value')!.set!; set.call(last, step.slice(2).replace(/\\n/g, '\n')); last.dispatchEvent(new (win as any).Event('input', { bubbles: true })); await wait(500); continue }
    const all = step.startsWith('=') ? [...doc.querySelectorAll(step.slice(1))] : [...doc.querySelectorAll('button, a, summary, [role=tab], label, input, textarea')].filter(e => `${e.textContent} ${e.getAttribute('aria-label') ?? ''} ${e.getAttribute('placeholder') ?? ''}`.toLowerCase().includes(step.toLowerCase()))
    last = all.find(e => seen(e) && !e.closest('[aria-hidden=true],[inert]')); if (!last) { console.warn('passo sem alvo', step); continue }
    last.focus?.({ preventScroll: true })
    for (const t of ['pointerdown', 'mousedown', 'pointerup', 'mouseup']) last.dispatchEvent(new (win as any).PointerEvent(t, { bubbles: true, cancelable: true, button: 0, pointerType: 'mouse' }))
    last.click(); await wait(900)
  }
}
export function Frames({ frames, w, h }: { frames: string[]; w: number[]; h: number[] }) {
  const [on, setOn] = useState(false)
  const [lines, setLines] = useState<string[]>([])
  useEffect(() => { note = (line) => setLines((l) => [...l, line]) }, [])
  useEffect(() => { for (const k of Object.keys(localStorage)) if (new URLSearchParams(location.search).get('tela')) localStorage.removeItem(k); const t = setTimeout(() => setOn(true), 700); return () => clearTimeout(t) }, [])
  if (!on) return null
  return <div style={{ position: 'fixed', inset: 0, zIndex: 9999, display: 'flex', gap: 10, background: '#888', padding: 6, boxSizing: 'border-box' }}>{frames.map((frame, k) => { const [route, ...steps] = frame.split('~'); return <iframe key={k} src={route} style={{ width: w[k % w.length], height: h.length ? h[k % h.length] : '100%', border: 0, flex: 'none', background: '#fff' }} onLoad={(e) => { const f = e.currentTarget as any; if (f.done) return; f.done = true; void run(f.contentWindow, steps) }} /> })}<pre data-medidas style={{ position: 'absolute', left: 0, bottom: 0, margin: 0, maxHeight: 1, overflow: 'hidden', opacity: .01 }}>{lines.join('\n')}</pre></div>
}
