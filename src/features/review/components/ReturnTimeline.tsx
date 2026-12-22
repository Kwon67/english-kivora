'use client'

import './review-scenes.css'
import { useRef, useState } from 'react'
import { useScene } from '@/components/scenes/useScene'
import { returnBuckets, type ReviewReturn } from '../lib/returnBuckets'

const PILE = 6

/**
 * What the answers just did: every phrase of the session falls into the moment it comes back. It is the idea of the
 * review, shown with the student's own cards. Tapping a moment lists its phrases.
 */
export default function ReturnTimeline({ returns }: { returns: ReviewReturn[] }) {
  const root = useRef<HTMLElement>(null)
  const buckets = returnBuckets(returns)
  const [picked, setPicked] = useState(() => {
    const fullest = Math.max(...buckets.map((bucket) => bucket.phrases.length))
    return buckets.findIndex((bucket) => bucket.phrases.length === fullest)
  })
  const active = buckets[picked]

  useScene(root, (timeline, select) => {
    timeline
      .from(select('.k-return-rail'), { scaleX: 0, duration: 0.9, ease: 'power3.inOut' }, 0)
      .from(select('.k-return-card'), { y: -96, rotation: (index) => (index % 2 ? 9 : -9), opacity: 0, duration: 0.7, ease: 'back.out(1.35)', stagger: { each: 0.06, from: 'start' }, clearProps: 'transform,opacity' }, 0.15)
      .from(select('.k-return-count'), { y: 10, opacity: 0, duration: 0.5, stagger: 0.07, clearProps: 'transform,opacity' }, 0.45)
  })

  return (
    <section ref={root} className="k-scene k-return" data-tone="lime" data-live data-own-motion aria-labelledby="return-title">
      <h2 id="return-title" className="k-scene-title">Quando elas voltam</h2>
      <p className="k-scene-note">Suas respostas marcaram a próxima vez de cada frase.</p>
      <div className="k-return-days" role="group" aria-label="Próximas voltas" data-enter>
        <span className="k-return-rail" aria-hidden="true" />
        {buckets.map((bucket, index) => (
          <button key={bucket.key} type="button" className="k-return-day" aria-pressed={picked === index} disabled={bucket.phrases.length === 0} onClick={() => setPicked(index)}>
            <span className="k-return-pile" aria-hidden="true">{bucket.phrases.slice(0, PILE).map((phrase, card) => <span key={`${phrase}-${card}`} className="k-return-card" />)}</span>
            <span className="k-return-count">{bucket.phrases.length}</span>
            <span className="k-return-label">{bucket.label}</span>
          </button>
        ))}
      </div>
      <ul key={active.key} className="k-return-phrases" aria-live="polite">
        {active.phrases.slice(0, 5).map((phrase, index) => <li key={`${phrase}-${index}`} lang="en">{phrase}</li>)}
        {active.phrases.length > 5 ? <li data-more>e mais {active.phrases.length - 5}</li> : null}
      </ul>
    </section>
  )
}
