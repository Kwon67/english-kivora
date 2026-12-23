'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useTransition, type ReactNode } from 'react'
import { Loader2 } from 'lucide-react'
import { startCurriculumPackAction } from '@/app/curriculum-actions'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'
import { notify } from '@/lib/toast'

/**
 * Abre a lição de um pack com um toque, de onde a pessoa estiver: na trilha ou na página da coleção.
 * Quando a lição já está esperando é só um link; quando não está, o servidor confere o nível e cria.
 */
export default function StartLessonButton({ packId, href, className, children, icon, 'aria-label': ariaLabel, 'data-testid': testId }: {
  packId: string
  href?: string | null
  className: string
  children: ReactNode
  icon?: ReactNode
  'aria-label'?: string
  'data-testid'?: string
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const inFlight = useRef(false)

  if (href) {
    return <Link href={href} transitionTypes={navForwardTransitionTypes} prefetch={false} className={className} aria-label={ariaLabel} data-testid={testId}>{children}{icon}</Link>
  }

  function start() {
    if (inFlight.current) return
    inFlight.current = true
    startTransition(async () => {
      try {
        const result = await startCurriculumPackAction(packId)
        if (!result.success) { notify.error(result.error); return }
        router.push(`/play/${result.assignmentId}`, { transitionTypes: navForwardTransitionTypes })
      } catch {
        notify.error('Não foi possível abrir a lição. Tente novamente.')
      } finally { inFlight.current = false }
    })
  }

  return <button type="button" onClick={start} disabled={pending} aria-busy={pending} className={className} aria-label={ariaLabel} data-testid={testId}>
    {children}{pending ? <Loader2 size={16} className="animate-spin motion-reduce:animate-none" aria-hidden="true" /> : icon}
  </button>
}
