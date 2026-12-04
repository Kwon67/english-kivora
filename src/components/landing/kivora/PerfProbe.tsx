'use client'
// PROBE: temporary scroll-smoothness meter for the preview. Remove before merge.
import { useEffect, useState } from 'react'

export default function PerfProbe() {
  const [text, setText] = useState('')
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (!params.has('perf')) return
    const speed = Number(params.get('perf')) || 1400
    const longTasks: { start: number; duration: number }[] = []
    let observer: PerformanceObserver | undefined
    try {
      observer = new PerformanceObserver(list => { for (const entry of list.getEntries()) longTasks.push({ start: entry.startTime, duration: Math.round(entry.duration) }) })
      observer.observe({ type: 'longtask', buffered: false })
    } catch {}
    const sections = Array.from(document.querySelectorAll<HTMLElement>('main > section, main > div, footer'))
    const label = (y: number) => {
      const mid = y + innerHeight / 2
      const hit = sections.find(section => { const top = section.offsetTop; return mid >= top && mid < top + section.offsetHeight })
      return hit?.id || hit?.getAttribute('aria-labelledby') || hit?.className.split(' ')[0].slice(-14) || '?'
    }
    const timer = setTimeout(() => {
      scrollTo(0, 0)
      const max = document.documentElement.scrollHeight - innerHeight
      const frames: { dt: number; at: number; where: string }[] = []
      let start = 0, last = 0
      const step = (now: number) => {
        if (!start) { start = last = now; requestAnimationFrame(step); return }
        frames.push({ dt: now - last, at: now, where: label(scrollY) })
        last = now
        const y = Math.min(max, (now - start) / 1000 * speed)
        scrollTo(0, y)
        if (y < max) { requestAnimationFrame(step); return }
        observer?.disconnect()
        const dts = frames.map(frame => frame.dt).sort((a, b) => a - b)
        const total = frames.reduce((sum, frame) => sum + frame.dt, 0)
        const slow = frames.filter(frame => frame.dt > 25)
        const bySection: Record<string, [number, number]> = {}
        for (const frame of frames) { const entry = bySection[frame.where] ??= [0, 0]; entry[0]++; if (frame.dt > 25) entry[1]++ }
        setText([
          `${innerWidth}x${innerHeight} cores ${navigator.hardwareConcurrency} lite ${document.documentElement.classList.contains('kivora-landing-lite')}`,
          `frames ${frames.length} fps ${(frames.length / total * 1000).toFixed(1)} p50 ${dts[dts.length >> 1].toFixed(1)} p95 ${dts[Math.floor(dts.length * .95)].toFixed(1)} max ${dts[dts.length - 1].toFixed(0)}`,
          `slow>25ms ${slow.length} (${(slow.length / frames.length * 100).toFixed(1)}%) longtasks ${longTasks.length} [${longTasks.slice(0, 8).map(task => `${task.duration}@${frames.find(frame => frame.at >= task.start)?.where ?? (task.start < start ? 'before' : 'after')}`).join(', ')}]`,
          ...Object.entries(bySection).map(([where, [count, bad]]) => `${where}: ${bad}/${count}`),
        ].join('\n'))
      }
      requestAnimationFrame(step)
    }, Number(params.get('wait')) || 2500)
    return () => { clearTimeout(timer); observer?.disconnect() }
  }, [])
  if (!text) return null
  return <pre style={{ position: 'fixed', zIndex: 9999, left: 8, top: 8, margin: 0, padding: 10, maxWidth: 'calc(100% - 16px)', background: '#111', color: '#9f9', font: '12px/1.4 monospace', whiteSpace: 'pre-wrap', pointerEvents: 'none' }}>{text}</pre>
}
