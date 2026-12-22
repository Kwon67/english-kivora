/* eslint-disable */
// @ts-nocheck
'use client'
import { useEffect } from 'react'
import { flushSync } from 'react-dom'
import { gsap } from '@/lib/gsap'
import GameClient from '../play/[assignmentId]/GameClient'
import { useGameStore } from '@/store/gameStore'
const PH = [['Can I have the bill, please?', 'Pode me trazer a conta, por favor?'], ['Goodbye', 'Tchau'], ['I usually wake up at seven.', 'Eu costumo acordar às sete.'], ['She is my older sister.', 'Ela é minha irmã mais velha.'], ['Where is the nearest bus stop?', 'Onde fica o ponto de ônibus mais próximo?'], ['Could you say that again?', 'Você pode repetir?'], ['I would like a window seat.', 'Eu gostaria de um assento na janela.'], ['The keys are on the table.', 'As chaves estão na mesa.']]
const cards = PH.map(([en, pt], i) => ({ id: `c${i}`, pack_id: 'p', english_phrase: en, portuguese_translation: pt, en, pt, audio_url: null }))
const wait = (ms) => new Promise(r => setTimeout(r, ms))
const setv = (el, v) => { Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })) }
const q1 = (x) => document.querySelector(x), all = (x) => [...document.querySelectorAll(x)]
async function shoot(at) {
  await Promise.resolve(); await Promise.resolve()
  const root = gsap.exportRoot(); const t0 = root.time(); root.pause()
  document.body.offsetHeight
  const anims = () => document.getAnimations()
  const base = new Map(anims().map(a => [a, Number(a.currentTime ?? 0)]))
  base.forEach((_, a) => a.pause())
  const css = [...document.styleSheets].map(s => { try { return s.href ? `<link rel="stylesheet" href="${s.href}">` : `<style>${[...s.cssRules].map(r => r.cssText).join('\n')}</style>` } catch { return '' } }).join('')
  const out = []
  for (const t of at) {
    root.time(t0 + t)
    let extra = '', n = 0
    const marked = []
    for (const a of anims()) { if (!base.has(a)) { base.set(a, 0); a.pause() } a.currentTime = base.get(a) + t * 1000 }
    for (const a of anims()) {
      const el = a.effect?.target; if (!el) continue; const ps = a.effect.pseudoElement ?? ''
      const c = getComputedStyle(el, ps || undefined); let k = el.getAttribute('data-fz'); if (!k) { k = `${n++}`; el.setAttribute('data-fz', k); marked.push(el) }
      extra += `[data-fz="${k}"]${ps}{transform:${c.transform}!important;opacity:${c.opacity}!important;scale:${c.scale}!important;rotate:${c.rotate}!important;translate:${c.translate}!important}`
    }
    const doc = document.documentElement
    out.push(`<!doctype html><html class="${doc.className}" lang="pt-BR"${[...doc.attributes].filter(x => x.name.startsWith('data-')).map(x => ` ${x.name}="${x.value}"`).join('')} style="${doc.getAttribute('style') ?? ''}"><head>${css}<style>*,*::before,*::after{animation:none!important;transition:none!important}${extra}</style></head>${document.body.outerHTML.replace(/<script[\s\S]*?<\/script>/g, '')}</html>`)
    marked.forEach(el => el.removeAttribute('data-fz'))
  }
  return out
}
export default function Lab({ q }) {
  const m = q.m ?? 'mc'
  useEffect(() => { let on = true; (async () => {
    if (q.mate) document.cookie = `kivora-mate=${q.mate}; path=/`
    await document.fonts.ready; await wait(1200); if (!on) return
    all('.gm-play .g-pill').find(b => /Come|Inici/.test(b.textContent))?.click(); await wait(1100)
    const at = (q.t ?? '0').split(',').map(Number)
    let act
    if (m === 'mc') { if (q.streak) useGameStore.setState({ correct: 2, currentStreak: 2 }); await wait(100); if (q.streak) { const f = (await import('@/lib/feedback')).feedback; f.success(); f.success() } const o = all('.kx-answer'); const i = o.findIndex(b => b.textContent.includes('Pode me trazer')); o[q.s === 'wrong' ? (i + 2) % o.length : i].click(); await wait(500); act = () => q1('.kx-go').click() }
    if (m === 'typing') { setv(q1('input'), q.s === 'right' ? 'can i have the bill please' : q.s === 'near' ? 'Can I have bill, please' : 'Where the bell now'); await wait(400); act = () => q1('button[type=submit]').click() }
    if (m === 'fim') { const n = Number(q.n ?? 8); const ids = Array.from({ length: n }, (_, i) => `c${i}`); act = () => flushSync(() => useGameStore.setState({ phase: 'result', correct: n, wrong: 1, maxStreak: 5, correctLog: ids, errorLog: q.miss === '0' ? [] : [{ cardId: 'c4', timestamp: '' }] })) }
    if (q.live) { act(); return }
    if (!q.pre) act(); await Promise.resolve()
    const box = (el) => { const r = el.getBoundingClientRect(); return [r.left, r.top + scrollY, r.width, r.height].map(v => Math.round(v * 10) / 10) }
    const info = { scrollY, cues: all('.k-cue').map(svg => ({ tf: svg.style.transform, g: svg.firstElementChild?.getAttribute('transform') })), answers: all('.kx-answer').map(box), song: all('.k-song svg').map(box), sprouted: all('[data-sprouted]').length }
    const frames = await shoot(at)
    window.parent.postMessage({ som: frames, info }, '*')
  })(); return () => { on = false } }, [])
  return <GameClient cards={m === 'fim' ? cards : cards.slice(0, 5)} gameMode={m === 'typing' ? 'typing' : 'multiple_choice'} assignmentId={'som-' + m + (q.s ?? '') + (q.k ?? '')} packName="No restaurante" typingDirection="pt-to-en" timerConfig={{ timeLimitMinutes: null, startedAt: null, deadlineAt: null }} />
}
