'use client'

import { useEffect } from 'react'
import { ArrowRight, Sparkle } from 'lucide-react'
import AudioButton from '@/components/ui/AudioButton'
import '@/features/game/components/exercise.css'
import type { ContinuousPhrase } from '../lib/types'

/** Uma frase nova, antes de qualquer pergunta: como se diz, como soa e o que quer dizer. */
export default function MeetPhrase({ phrase, onNext }: { phrase: ContinuousPhrase; onNext: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || event.repeat || (event.target instanceof HTMLElement && event.target.closest('button, a, [role=dialog]'))) return
      event.preventDefault()
      onNext()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onNext])

  return (
    <div className="kx kx-meet" data-testid="continuous-meet">
      <div className="kx-top">
        <p className="kx-instruction"><Sparkle aria-hidden="true" />Frase nova</p>
        <AudioButton url={phrase.audioUrl} fallbackText={phrase.english} autoPlay variant="game" />
      </div>
      <div className="kx-meet-phrase">
        <h2 className={`kx-prompt${phrase.english.length > 34 ? ' kx-prompt--long' : ''}`} lang="en">{phrase.english}</h2>
        <p lang="pt-BR">{phrase.portuguese}</p>
      </div>
      <button type="button" onClick={onNext} className="kx-go">Continuar <ArrowRight aria-hidden="true" /></button>
    </div>
  )
}
