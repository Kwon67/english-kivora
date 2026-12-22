/* eslint-disable */
// @ts-nocheck
'use client'
import { useEffect, useState } from 'react'
export default function Folha({ q }) {
  const [frames, set] = useState([]); const [info, setInfo] = useState(null); const [on, go] = useState(false)
  useEffect(() => { go(true); const f = (e) => { if (e.data?.som) { set(e.data.som); setInfo(e.data.info) } }; addEventListener('message', f); return () => removeEventListener('message', f) }, [])
  const y = Number(q.y ?? 0), h = Number(q.h ?? 844), z = Number(q.z ?? 1), w = Number(q.w ?? 390), x = Number(q.x ?? 0), cw = Number(q.cw ?? w); const t = (q.t ?? '0').split(',')
  const src = '/som?' + new URLSearchParams(Object.entries(q).filter(([k]) => ['m', 's', 't', 'n', 'mate', 'miss', 'streak', 'pre', 'k'].includes(k)))
  if (!on) return null
  return <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: '#999', overflow: 'hidden' }}>
    <iframe src={src} style={{ position: 'absolute', left: -3000, width: w, height: 844, border: 0 }} />
    {q.info && info ? <pre id="info" style={{ position: 'absolute', bottom: 0, left: 0, font: '11px monospace', whiteSpace: 'pre-wrap', maxWidth: 1800 }}>{JSON.stringify(info)}</pre> : null}
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>{frames.map((html, i) => <div key={i} style={{ width: cw * z, height: h * z, overflow: 'hidden', position: 'relative', background: '#fff' }}>
      <iframe srcDoc={q.nocue ? html + '<style>.k-cues{display:none}</style>' : html} style={{ width: w, height: Math.max(844, y + h, Number(q.ph ?? 0)), border: 0, position: 'absolute', left: -x * z, top: -(q.ys ? Number(q.ys.split(',')[i]) : y) * z, transform: `scale(${z})`, transformOrigin: '0 0' }} />
      {q.nolabel ? null : <b style={{ position: 'absolute', right: 4, bottom: 2, font: '12px monospace', color: '#c00' }}>{t[i]}</b>}</div>)}</div>
  </div>
}
