import Link from 'next/link'
import { ArrowRight, ArrowUpRight } from 'lucide-react'
import PracticeRoutes from '@/components/learning/PracticeRoutes'
import { resolveReviewRest, type ReviewRestInput } from '../lib/reviewRest'

export type ReviewRestProps = Omit<ReviewRestInput, 'completed'>

/** O que a Revisão mostra sem nenhuma frase na mão. Quem decide a mensagem é `resolveReviewRest`. */
export default function ReviewRest({ completed = 0, saving = false, ...input }: ReviewRestProps & { completed?: number; saving?: boolean }) {
  const rest = resolveReviewRest({ ...input, completed })
  const Arrow = rest.primary.href === '/today' ? ArrowUpRight : ArrowRight

  return <div className="gm" data-granola="review" data-testid="review-rest" data-rest={rest.kind}>
    <header>
      <p className="gm-eyebrow">{rest.eyebrow}</p>
      <h1 className="gm-display">{rest.title} <em>{rest.accent}</em></h1>
      <p className="gm-sub">{rest.text}</p>
      <div className="gm-actions">
        {/* The next screen reads the answers just given, so it waits for the last one to be saved. */}
        {saving
          ? <button type="button" className="g-pill" disabled>Salvando</button>
          : <Link href={rest.primary.href} prefetch={false} className="g-pill" data-testid="review-rest-cta">{rest.primary.label} <Arrow size={17} aria-hidden="true" /></Link>}
        {rest.secondary ? <Link href={rest.secondary.href} prefetch={false} className="gm-link">{rest.secondary.label}</Link> : null}
      </div>
    </header>
    {input.firstDay ? null : <PracticeRoutes />}
  </div>
}
