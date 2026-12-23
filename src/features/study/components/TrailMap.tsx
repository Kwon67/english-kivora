'use client'

import './trail.css'
import Link from 'next/link'
import { useRef, useState, type CSSProperties } from 'react'
import { ArrowRight, Check, Flag } from 'lucide-react'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'
import StartLessonButton from './StartLessonButton'
import { countIn, useScene } from '@/components/scenes/useScene'
import { trailLine, trailPoints, type Trail } from '../lib/trailStops'

const WIDE = { width: 640, height: 170, margin: 34 }
const COMPACT = { width: 340, height: 170, margin: 32 }

function Line({ trail, size, className }: { trail: Trail; size: typeof WIDE; className: string }) {
  const points = trailPoints(trail.stops.length, size.width, size.height, size.margin)
  return (
    <svg className={className} viewBox={`0 0 ${size.width} ${size.height}`} aria-hidden="true">
      <path className="k-trail-ahead" d={trailLine(points)} />
      {trail.reached > 0 ? <path className="k-trail-done" pathLength={1} d={trailLine(points.slice(0, trail.reached + 1))} /> : null}
    </svg>
  )
}

/**
 * The learner's level drawn as a path: what is behind, where they are, what comes next and the exam at the end. The line
 * already walked draws itself once and the stops land along it. Tapping a stop says which lesson it is.
 */
export default function TrailMap({ trail, level, done, total, estimatedLevel, first }: {
  trail: Trail; level: string; done: number; total: number; estimatedLevel?: string | null
  /** No primeiro dia a trilha aponta pro mesmo passo que o Início, em vez de abrir a lição direto. */
  first?: { href: string; label: string; title: string; note: string }
}) {
  const root = useRef<HTMLElement>(null)
  const start = Math.min(trail.reached, trail.stops.length - 1)
  const [picked, setPicked] = useState(start)
  const stop = trail.stops[picked]
  const guided = first && picked === start ? first : null
  const wide = trailPoints(trail.stops.length, WIDE.width, WIDE.height, WIDE.margin)
  const compact = trailPoints(trail.stops.length, COMPACT.width, COMPACT.height, COMPACT.margin)

  useScene(root, (timeline, select) => {
    timeline
      .from(select('.k-trail-done'), { strokeDashoffset: 1, duration: 1.1, ease: 'power2.inOut' }, 0)
      .from(select('.k-trail-stop'), { scale: 0, opacity: 0, duration: 0.7, ease: 'back.out(2)', stagger: 0.085, clearProps: 'transform,opacity' }, 0.1)
      .from(select('.k-trail-ring'), { scale: 0.5, opacity: 0.9, duration: 1.1, ease: 'power2.out', repeat: 2, repeatDelay: 0.25 }, 0.95)
    countIn(timeline, select('.k-trail-count')[0] as Element | undefined, done, 0.15)
  })

  return (
    <section ref={root} className="k-scene k-trail" data-tone="lime" data-live data-own-motion aria-labelledby="trail-title">
      <div className="k-scene-head">
        <div>
          <h2 id="trail-title" className="k-scene-title">Seu caminho no {level}</h2>
          <p className="k-scene-note"><span className="k-trail-count">{done}</span> de {total} lições concluídas.{estimatedLevel ? ` Nível estimado: ${estimatedLevel}.` : ''}</p>
        </div>
      </div>
      <div className="k-trail-map" data-enter>
        <Line trail={trail} size={WIDE} className="k-trail-svg k-trail-svg--wide" />
        <Line trail={trail} size={COMPACT} className="k-trail-svg k-trail-svg--compact" />
        <ol className="k-trail-stops">
          {trail.stops.map((item, index) => (
            <li key={item.key} style={{
              '--x': `${(wide[index].x / WIDE.width) * 100}%`, '--y': `${(wide[index].y / WIDE.height) * 100}%`,
              '--cx': `${(compact[index].x / COMPACT.width) * 100}%`, '--cy': `${(compact[index].y / COMPACT.height) * 100}%`,
            } as CSSProperties}>
              <button type="button" className="k-trail-stop" data-state={item.state} data-here={index === trail.reached || undefined} aria-pressed={picked === index} aria-label={`${item.name}. ${item.note}`} onClick={() => setPicked(index)}>
                {index === trail.reached ? <span className="k-trail-ring" aria-hidden="true" /> : null}
                {item.state === 'done' ? <Check size={16} strokeWidth={2.4} aria-hidden="true" /> : item.state === 'exam' ? <Flag size={16} strokeWidth={2} aria-hidden="true" /> : <i aria-hidden="true" />}
              </button>
            </li>
          ))}
        </ol>
      </div>
      <div className="k-trail-info" aria-live="polite">
        <p key={stop.key}><strong>{guided?.title ?? stop.name}</strong><small>{guided?.note ?? stop.note}</small></p>
        {guided
          ? <Link href={guided.href} transitionTypes={navForwardTransitionTypes} prefetch={false} className="g-pill g-pill--small" data-testid="continue-learning">{guided.label}<ArrowRight size={16} aria-hidden="true" /></Link>
          : first ? null
            : stop.state === 'exam'
              ? stop.href ? <Link href={stop.href} transitionTypes={navForwardTransitionTypes} prefetch={false} className="g-pill g-pill--small" data-testid="continue-learning">Fazer a prova<ArrowRight size={16} aria-hidden="true" /></Link> : null
              : stop.packId && (stop.state !== 'open' || stop.href)
                ? <StartLessonButton key={stop.key} packId={stop.packId} href={stop.href} className={stop.state === 'done' ? 'gm-row-action' : 'g-pill g-pill--small'} data-testid={picked === start ? 'continue-learning' : undefined}
                    aria-label={`${stop.state === 'done' ? 'Refazer' : stop.started ? 'Continuar' : 'Começar'}: ${stop.name}`} icon={<ArrowRight size={16} aria-hidden="true" />}>{stop.state === 'done' ? 'Refazer' : stop.started ? 'Continuar' : 'Começar'}</StartLessonButton>
                : null}
      </div>
    </section>
  )
}
