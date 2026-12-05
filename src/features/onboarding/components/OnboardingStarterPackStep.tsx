'use client'

import { ArrowRight, Loader2 } from 'lucide-react'
import { CEFR_LEVEL_LABELS, normalizePackLevel } from '@/features/cefr/lib/cefrLevels'
import type { RankedStarterPack } from '@/features/onboarding/lib/suggestStarterPack'
import {
  onboardingActionRow,
  onboardingPackMetaPill,
  onboardingPackSkeletonBlock,
  onboardingPackSuggestOption,
  onboardingPrimaryButton,
  onboardingSecondaryButton,
} from '@/features/onboarding/lib/onboardingUi'
import OnboardingShell from './OnboardingShell'

type OnboardingStarterPackStepProps = {
  packs: RankedStarterPack[]
  recommended: RankedStarterPack | null
  selectedPackId: string | null
  loading: boolean
  error?: string
  isLoadingPacks: boolean
  preAssigned?: boolean
  showStarterSuggestion?: boolean
  onSelectPack: (packId: string) => void
  onBack: () => void
  onAssign: () => void
  onSkip: () => void
}

function PackCardSkeleton() {
  return (
    <article className="gm-ob-pack" aria-hidden="true">
      <div className="gm-ob-stack">
        <div className="gm-ob-tags">
          <div className={`h-7 w-28 ${onboardingPackSkeletonBlock}`} />
          <div className={`h-7 w-36 ${onboardingPackSkeletonBlock}`} />
        </div>
        <div className={`h-8 w-3/4 max-w-sm ${onboardingPackSkeletonBlock}`} />
        <div className={`h-4 w-full ${onboardingPackSkeletonBlock}`} />
        <div className={`h-4 w-5/6 ${onboardingPackSkeletonBlock}`} />
      </div>
    </article>
  )
}

export default function OnboardingStarterPackStep({
  packs,
  recommended,
  selectedPackId,
  loading,
  error,
  isLoadingPacks,
  preAssigned = false,
  showStarterSuggestion = false,
  onSelectPack,
  onBack,
  onAssign,
  onSkip,
}: OnboardingStarterPackStepProps) {
  const activePack = packs.find((pack) => pack.id === selectedPackId) ?? recommended ?? packs[0] ?? null

  return (
    <OnboardingShell
      step={5}
      totalSteps={5}
      title="Seu pack inicial"
      subtitle={
        preAssigned
          ? 'Com base no seu teste, este pack já está na sua rotina de revisão.'
          : 'Sugerimos um pack para começar hoje. Você pode trocar depois no catálogo.'
      }
    >
      <div className="gm-ob-step" data-testid="onboarding-starter-pack-step">
        {showStarterSuggestion && !preAssigned ? (
          <p
            className="gm-ob-note"
            data-testid="onboarding-starter-pack-suggestion"
          >
            Nível ainda não avaliado — esta é uma{' '}
            <strong>sugestão</strong> para começar pelo Básico
            (A2), não uma medição do seu inglês.
          </p>
        ) : null}

        {isLoadingPacks ? (
          <PackCardSkeleton />
        ) : activePack ? (
          <article className="gm-ob-pack">
            <div className="gm-ob-stack">
              <div className="gm-ob-tags">
                <span className={onboardingPackMetaPill}>
                  {normalizePackLevel(activePack.level)}
                  {' — '}
                  {CEFR_LEVEL_LABELS[normalizePackLevel(activePack.level)]}
                </span>
                <span
                  className={onboardingPackMetaPill}
                  title={activePack.matchReason}
                >
                  {activePack.matchReason}
                </span>
              </div>
              <h2 className="gm-ob-pack-name">
                {activePack.name}
              </h2>
              {activePack.description ? (
                <p className="gm-ob-text">
                  {activePack.description}
                </p>
              ) : null}
            </div>
          </article>
        ) : !error && (
          <p className="gm-ob-text">
            Não encontramos packs públicos agora. Você pode explorar o catálogo depois.
          </p>
        )}

        {!isLoadingPacks && !preAssigned && packs.length > 1 ? (
          <div className="gm-ob-stack">
            <p className="gm-prompt-label">
              Outras sugestões
            </p>
            {packs.map((pack) => {
              const selected = pack.id === (selectedPackId ?? activePack?.id)
              return (
                <button
                  key={pack.id}
                  type="button"
                  disabled={loading}
                  aria-pressed={selected}
                  onClick={() => onSelectPack(pack.id)}
                  className={onboardingPackSuggestOption(selected)}
                >
                  <span className="gm-ob-pick-name">
                    {pack.name}
                  </span>
                  <span className="gm-ob-pick-mark" aria-hidden />
                </button>
              )
            })}
          </div>
        ) : null}

        {error && <p role="alert" className="gm-alert">{error}</p>}
        <div className={onboardingActionRow}>
          <button
            type="button"
            disabled={loading || isLoadingPacks || !activePack}
            onClick={onAssign}
            className={onboardingPrimaryButton}
            data-testid="onboarding-starter-pack-assign"
          >
            {preAssigned ? 'Começar a estudar' : 'Adicionar à rotina'}
            <ArrowRight size={17} aria-hidden />
          </button>
          {!preAssigned ? (
            <button
              type="button"
              disabled={loading || isLoadingPacks}
              onClick={onSkip}
              className={onboardingSecondaryButton}
              data-testid="onboarding-starter-pack-skip"
            >
              Explorar depois
            </button>
          ) : null}
          <button
            type="button"
            disabled={loading || isLoadingPacks}
            onClick={onBack}
            className={onboardingSecondaryButton}
          >
            Voltar
          </button>
        </div>

        {loading ? (
          <p className="gm-ob-status" aria-live="polite">
            <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden />
            {isLoadingPacks ? 'Carregando sugestões...' : 'Finalizando...'}
          </p>
        ) : null}
      </div>
    </OnboardingShell>
  )
}
