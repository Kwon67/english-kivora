'use client'
export function Frames({ route, n, w, from }: { route: string; n: number; w: number; from: number }) {
  return <div style={{ display: 'flex', gap: 16, background: '#888', padding: 8, height: '100vh', boxSizing: 'border-box' }}>{Array.from({ length: n }, (_, i) =>
    <iframe key={i} src={route} style={{ width: w, height: '100%', border: 0, flex: 'none', background: '#fff' }} onLoad={(e) => { const f = e.currentTarget; setTimeout(() => { const d = f.contentWindow!; let y = 0; const goal = from + i * (f.clientHeight - 130); const s = () => { y = Math.min(goal, y + 300); d.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior }); if (y < goal) setTimeout(s, 90) }; s() }, 1500) }} />)}</div>
}
