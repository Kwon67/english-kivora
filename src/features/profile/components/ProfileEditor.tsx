'use client'

import { useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Loader2 } from 'lucide-react'
import { saveLearnerProfileAction } from '@/app/profile-actions'
import ProfileFields from './ProfileFields'
import type { KivoraCharacterId } from '@/features/profile/characters/characters'

type ProfileEditorProps = {
  initialName: string
  initialCharacter: KivoraCharacterId
  /** False until the learner saves a profile for the first time. */
  saved: boolean
}

export default function ProfileEditor({ initialName, initialCharacter, saved }: ProfileEditorProps) {
  const router = useRouter()
  const lock = useRef(false)
  const [name, setName] = useState(initialName)
  const [character, setCharacter] = useState(initialCharacter)
  const [stored, setStored] = useState(saved ? { name: initialName, character: initialCharacter } : null)
  const [nameError, setNameError] = useState('')
  const [feedback, setFeedback] = useState<{ state: 'success' | 'error'; text: string } | null>(null)
  const [isPending, startTransition] = useTransition()
  const changed = !stored || stored.name !== name.trim() || stored.character !== character

  function save() {
    if (lock.current) return
    lock.current = true
    setNameError('')
    setFeedback(null)
    startTransition(async () => {
      try {
        const result = await saveLearnerProfileAction({ name, character })
        if (result.ok) {
          setName(result.profile.name ?? name)
          setStored({ name: result.profile.name ?? name, character })
          setFeedback({ state: 'success', text: 'Perfil salvo.' })
          router.refresh()
        } else if (result.field === 'name') setNameError(result.error)
        else setFeedback({ state: 'error', text: result.error })
      } catch {
        setFeedback({ state: 'error', text: 'Não foi possível salvar. Verifique a conexão e tente novamente.' })
      } finally { lock.current = false }
    })
  }

  return (
    <form className="gm-ob-step kv-profile-form" onSubmit={(event) => { event.preventDefault(); save() }} noValidate data-testid="profile-editor">
      <ProfileFields
        name={name}
        character={character}
        nameError={nameError}
        disabled={isPending}
        onName={(next) => { setName(next); setNameError(''); setFeedback(null) }}
        onCharacter={(next) => { setCharacter(next); setFeedback(null) }}
      />
      <div className="gm-ob-actions">
        <button type="submit" className="g-pill" disabled={isPending || !changed || !name.trim()} data-testid="profile-save">
          {isPending ? 'Salvando…' : 'Salvar perfil'}
          {isPending
            ? <Loader2 size={17} className="animate-spin motion-reduce:animate-none" aria-hidden />
            : <ArrowRight size={17} aria-hidden />}
        </button>
        <p className="gm-feedback kv-profile-feedback" role={feedback?.state === 'error' ? 'alert' : 'status'} data-state={feedback?.state}>{feedback?.text}</p>
      </div>
    </form>
  )
}
