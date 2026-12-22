'use client'
import { useEffect, useState } from 'react'
export function Frames({ route, n, w, from }: { route: string[]; n: number; w: number; from: number }) {
  const [on, setOn] = useState(false)
  useEffect(() => { const t = setTimeout(() => setOn(true), Number(new URLSearchParams(location.search).get("t") ?? 1500)); return () => clearTimeout(t) }, [])
  if (!on) return null
  return <div aria-hidden style={{ display: 'flex', gap: 16, background: '#888', padding: 8, height: '100vh', boxSizing: 'border-box' }}>{route.flatMap(r => Array.from({ length: n }, (_, i) => ({ r, i }))).map(({ r, i }, k) =>
    <iframe key={k} src={r} aria-hidden style={{ width: w, height: '100%', border: 0, flex: 'none', background: '#fff' }} onLoad={(e) => { const f = e.currentTarget; setTimeout(() => { const d = f.contentWindow!; let y = 0; const goal = from + i * (f.clientHeight - 130); const s = () => { y = Math.min(goal, y + 300); d.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior }); if (y < goal) setTimeout(s, 90) }; s() }, 1500) }} />)}</div>
}
