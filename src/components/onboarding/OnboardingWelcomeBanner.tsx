import './first-steps.css'
import Link from 'next/link'
import { ArrowRight, BookOpen, ClipboardCheck, Clock } from 'lucide-react'
import { getDailyGoalLabel } from '@/features/onboarding/lib/onboardingInterests'
import type { OnboardingDailyGoalMinutes } from '@/features/onboarding/lib/onboardingInterests'
import type { OnboardingLevelSource } from '@/features/onboarding/lib/onboardingStatus'
import { navForwardTransitionTypes } from '@/lib/navigationTransitions'

type OnboardingWelcomeBannerProps = {
  dailyGoalMinutes: OnboardingDailyGoalMinutes
  levelSource?: OnboardingLevelSource | null
  placementConfidence?: number | null
  starterPackName?: string | null
  starterPackHref?: string | null
}

export default function OnboardingWelcomeBanner({
  dailyGoalMinutes,
  levelSource,
  placementConfidence,
  starterPackName,
  starterPackHref,
}: OnboardingWelcomeBannerProps) {
  const showPlacementConfidence =
    levelSource === 'placement' &&
    placementConfidence != null &&
    placementConfidence >= 0

  return (
    <section data-testid="onboarding-welcome-banner" className="k-start" aria-labelledby="routine-ready-title">
      <h2 id="routine-ready-title">Sua rotina está <em>pronta.</em></h2>
      <p className="k-start-lead">
        {levelSource === 'skipped'
          ? `Meta diária de ${dailyGoalMinutes} minutos. Você começa no Iniciante (A1), do zero. Quando quiser, o teste rápido mostra se dá pra subir.`
          : `Meta diária de ${dailyGoalMinutes} minutos e nível ajustado. Comece pela primeira sessão para ganhar ritmo.`}
      </p>

      <ul className="k-start-facts" aria-label="O que você escolheu">
        <li><Clock aria-hidden="true" />{getDailyGoalLabel(dailyGoalMinutes)}</li>
        {levelSource === 'skipped' ? <li data-testid="onboarding-skipped-level-pill"><ClipboardCheck aria-hidden="true" />Começando no A1</li> : null}
        {showPlacementConfidence ? <li data-testid="onboarding-placement-confidence-pill"><ClipboardCheck aria-hidden="true" />Teste de nível: {placementConfidence}% de confiança</li> : null}
        {starterPackName ? <li><BookOpen aria-hidden="true" />Pack inicial: {starterPackName}</li> : null}
      </ul>

      <div className="gm-actions">
        <Link href={starterPackHref ?? '/explore'} transitionTypes={navForwardTransitionTypes} prefetch={false} className="g-pill">
          {starterPackHref ? 'Começar pack inicial' : 'Explorar coleções'}
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <Link href="#trilha" transitionTypes={navForwardTransitionTypes} prefetch={false} className="gm-link">Ver minha trilha</Link>
      </div>
    </section>
  )
}
