'use client'

import { useState } from 'react'
import { ArrowLeft, ArrowRight, Loader2, LockKeyhole } from 'lucide-react'
import { saveLearnerProfileAction } from '@/app/profile-actions'
import ProfileFields from '@/features/profile/components/ProfileFields'
import type { KivoraCharacterId } from '@/features/profile/characters/characters'
import { onboardingConnectionError } from '../lib/onboardingConnectionError'
import { onboardingPrimaryButton } from '../lib/onboardingUi'
import OnboardingShell from './OnboardingShell'

type OnboardingProfileStepProps = {
  name: string
  character: KivoraCharacterId
  totalSteps: number
  onName: (name: string) => void
  onCharacter: (character: KivoraCharacterId) => void
  onBack: () => void
  onDone: () => void
}

export default function OnboardingProfileStep({ name, character, totalSteps, onName, onCharacter, onBack, onDone }: OnboardingProfileStepProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<{ text: string; field?: 'name' } | null>(null)

  async function save() {
    if (loading) return
    setError(null)
    setLoading(true)
    const result = await saveLearnerProfileAction({ name, character }).catch(onboardingConnectionError)
    setLoading(false)
    if (result.ok) onDone()
    else setError({ text: result.error, field: 'field' in result ? result.field : undefined })
  }

  return (
    <OnboardingShell
      step={2}
      totalSteps={totalSteps}
      title="Crie seu perfil"
      subtitle="Um nome e um personagem do Kivora pra estudar com você. Dá pra trocar quando quiser."
      aside={<p className="gm-ob-meta"><LockKeyhole size={15} strokeWidth={1.75} aria-hidden />Só você vê o seu perfil</p>}
    >
      <form className="gm-ob-step" onSubmit={(event) => { event.preventDefault(); void save() }} noValidate data-testid="onboarding-profile-step">
        <ProfileFields
          name={name}
          character={character}
          nameError={error?.field === 'name' ? error.text : undefined}
          disabled={loading}
          onName={(next) => { onName(next); setError(null) }}
          onCharacter={onCharacter}
        />
        {error && error.field !== 'name' && <p role="alert" className="gm-alert">{error.text}</p>}
        <div className="gm-ob-actions gm-ob-actions--dock" data-ob-item>
          <button type="submit" disabled={loading || !name.trim()} className={onboardingPrimaryButton} data-testid="onboarding-profile-save">
            {loading ? 'Salvando…' : 'Continuar'}
            {loading
              ? <Loader2 size={17} className="animate-spin motion-reduce:animate-none" aria-hidden />
              : <ArrowRight size={17} aria-hidden />}
          </button>
          <button type="button" disabled={loading} onClick={onBack} className="gm-back">
            <ArrowLeft size={16} aria-hidden />
            Voltar
          </button>
          <button type="button" disabled={loading} onClick={onDone} className="gm-back kv-profile-skip" data-testid="onboarding-profile-skip">Agora não</button>
        </div>
      </form>
    </OnboardingShell>
  )
}
