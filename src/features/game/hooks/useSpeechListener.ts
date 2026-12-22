'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { openRecognizer } from '@/features/game/lib/openRecognizer'
import { createSpeechListener, type SpeechListener, type SpeechPhase, type SpeechProblem } from '@/features/game/lib/speechListener'
import { releasePrewarmedMicrophone, requestMicrophoneAccess } from '@/lib/microphone'

type Options = {
  expectedPhrase: string
  fast?: boolean
  onDone: (text: string) => void
  onProblem: (problem: SpeechProblem | 'unsupported') => void
}

/** Liga a escuta (`speechListener`) a uma tela. */
export function useSpeechListener({ expectedPhrase, fast = false, onDone, onProblem }: Options) {
  const [phase, setPhase] = useState<SpeechPhase>('idle')
  const [heard, setHeard] = useState('')
  /** Microfone aberto há um tempo sem ouvir nada. */
  const [quiet, setQuiet] = useState(false)
  const listener = useRef<SpeechListener | null>(null)
  const handlers = useRef({ onDone, onProblem })
  useEffect(() => { handlers.current = { onDone, onProblem } })

  useEffect(() => {
    const device = openRecognizer()
    if (!device) {
      const timer = setTimeout(() => handlers.current.onProblem('unsupported'), 0)
      return () => clearTimeout(timer)
    }

    const current = createSpeechListener({
      ...device,
      expectedPhrase,
      fast,
      onPhase: (next) => { setPhase(next); setQuiet(false) },
      onHeard: (text) => { setHeard(text); setQuiet(false) },
      onQuiet: () => setQuiet(true),
      onDone: (text) => handlers.current.onDone(text),
      onProblem: (problem) => handlers.current.onProblem(problem),
      askForMicrophone: requestMicrophoneAccess,
    })
    listener.current = current
    // O iPhone corta o microfone quando a aba some; religar escondido viraria "microfone bloqueado".
    const hide = () => { if (document.hidden) current.drop() }
    document.addEventListener('visibilitychange', hide)
    return () => {
      document.removeEventListener('visibilitychange', hide)
      current.dispose()
      listener.current = null
      releasePrewarmedMicrophone()
    }
  }, [expectedPhrase, fast])

  const start = useCallback(() => {
    releasePrewarmedMicrophone()
    listener.current?.start()
  }, [])
  const stop = useCallback(() => listener.current?.stop(), [])

  return { phase, heard, quiet, start, stop }
}
