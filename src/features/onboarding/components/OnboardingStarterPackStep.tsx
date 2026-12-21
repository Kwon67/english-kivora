'use client'

import { ArrowLeft, ArrowRight, Loader2, Sparkles } from 'lucide-react'
import { CEFR_LEVEL_LABELS, normalizePackLevel } from '@/features/cefr/lib/cefrLevels'
import type { RankedStarterPack } from '@/features/onboarding/lib/suggestStarterPack'
import {
  onboardingPackMetaPill,
  onboardingPackSkeletonBlock,
  onboardingPackSuggestOption,
  onboardingPrimaryButton,
  onboardingSecondaryButton,
} from '@/features/onboarding/lib/onboardingUi'
import CharacterFigure from '@/features/profile/components/CharacterFigure'
import CharacterLife from '@/features/profile/components/CharacterLife'
import type { KivoraCharacterId } from '@/features/profile/characters/characters'
import OnboardingShell from './OnboardingShell'

type OnboardingStarterPackStepProps = {
  character: KivoraCharacterId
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
          <div className={`h-6 w-28 ${onboardingPackSkeletonBlock}`} />
          <div className={`h-6 w-36 ${onboardingPackSkeletonBlock}`} />
        </div>
        <div className={`h-9 w-3/4 max-w-sm ${onboardingPackSkeletonBlock}`} />
        <div className={`h-4 w-full ${onboardingPackSkeletonBlock}`} />
        <div className={`h-4 w-5/6 ${onboardingPackSkeletonBlock}`} />
      </div>
    </article>
  )
}

export default function OnboardingStarterPackStep({
  character,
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
  const activeLevel = activePack ? normalizePackLevel(activePack.level) : null

  return (
    <OnboardingShell
      step={6}
      totalSteps={6}
      title="Seu primeiro pack"
      subtitle={
        preAssigned
          ? 'Escolhemos pelo seu teste e pelos seus temas. Ele já está na sua rotina de revisão.'
          : 'Escolhemos pelos seus temas. Você pode trocar quando quiser, no catálogo.'
      }
      aside={
        showStarterSuggestion && !preAssigned ? (
          <p className="gm-ob-meta" data-testid="onboarding-starter-pack-suggestion">
            <Sparkles size={15} strokeWidth={1.75} aria-hidden />
            Separamos frases de iniciante, do A1.
          </p>
        ) : null
      }
    >
      <div className="gm-ob-step" data-testid="onboarding-starter-pack-step">
        {isLoadingPacks ? (
          <PackCardSkeleton />
        ) : activePack ? (
          <article className="gm-ob-pack kv-pack" data-ob-item>
            {/* The learner's character leans over the top of the card and hops when the pack changes. */}
            <div className="kv-pack-peek" aria-hidden="true">
              <span key={activePack.id}><CharacterLife className="kv-life" idle entrance="signature" entranceDelay={1.1}><CharacterFigure character={character} /></CharacterLife></span>
            </div>
            <p className="kv-pack-says" lang="en">Ready?</p>
            <div className="gm-ob-stack">
              <div className="gm-ob-tags">
                <span className={onboardingPackMetaPill}>
                  {activeLevel} · {activeLevel ? CEFR_LEVEL_LABELS[activeLevel] : ''}
                </span>
                {activePack.matchReason ? (
                  <span className={`${onboardingPackMetaPill} gm-ob-tag--quiet`} title={activePack.matchReason}>
                    {activePack.matchReason}
                  </span>
                ) : null}
              </div>
              <h2 className="gm-ob-pack-name">{activePack.name}</h2>
              {activePack.description ? (
                <p className="gm-ob-text">{activePack.description}</p>
              ) : null}
            </div>
          </article>
        ) : !error && (
          <p className="gm-ob-text" data-ob-item>
            Não encontramos packs agora. Você pode escolher um no catálogo depois.
          </p>
        )}

        {!isLoadingPacks && !preAssigned && packs.length > 1 ? (
          <div className="gm-ob-stack" data-ob-item>
            <p className="gm-prompt-label">Ou escolha outro</p>
            <div className="gm-ob-picks" role="radiogroup" aria-label="Packs sugeridos">
              {packs.map((pack) => {
                const selected = pack.id === (selectedPackId ?? activePack?.id)
                return (
                  <button
                    key={pack.id}
                    type="button"
                    role="radio"
                    disabled={loading}
                    aria-checked={selected}
                    onClick={() => onSelectPack(pack.id)}
                    className={onboardingPackSuggestOption(selected)}
                  >
                    <span className="gm-ob-pick-mark" aria-hidden />
                    <span className="gm-ob-pick-name">{pack.name}</span>
                    <span className="gm-ob-pick-level">{normalizePackLevel(pack.level)}</span>
                  </button>
                )
              })}
            </div>
          </div>
        ) : null}

        {error && <p role="alert" className="gm-alert">{error}</p>}
        {loading ? (
          <p className="gm-ob-status" aria-live="polite">
            <Loader2 size={15} className="animate-spin motion-reduce:animate-none" aria-hidden />
            {isLoadingPacks ? 'Buscando sugestões...' : 'Preparando sua primeira sessão...'}
          </p>
        ) : null}

        <div className="gm-ob-actions gm-ob-actions--dock" data-ob-item>
          <button
            type="button"
            disabled={loading || isLoadingPacks || !activePack}
            onClick={onAssign}
            className={onboardingPrimaryButton}
            data-testid="onboarding-starter-pack-assign"
          >
            {preAssigned ? 'Começar a estudar' : 'Adicionar e começar'}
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
              Escolher depois
            </button>
          ) : null}
          <button
            type="button"
            disabled={loading || isLoadingPacks}
            onClick={onBack}
            className="gm-back"
          >
            <ArrowLeft size={16} aria-hidden />
            Voltar
          </button>
        </div>
      </div>
    </OnboardingShell>
  )
}
