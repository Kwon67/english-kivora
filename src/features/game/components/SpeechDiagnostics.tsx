'use client'

import { useState, useSyncExternalStore } from 'react'
import { readWarmUp, saveWarmUp, type WarmUp } from '@/features/game/lib/iosRecognizer'
import { readSpeechLog, watchSpeechLog, type SpeechLogLine } from '@/features/game/lib/speechLog'
import { isPreviewHost } from '@/features/game/lib/speechSupport'
import './speechDiagnostics.css'

const NO_LINES: readonly SpeechLogLine[] = []
const WARM_UPS: { value: WarmUp; label: string }[] = [
  { value: 'spoken', label: 'Com voz' },
  { value: 'muted', label: 'Voz muda' },
  { value: 'none', label: 'Sem voz' },
]

const stay = () => () => undefined

/** O passo a passo da escuta na tela, pra fotografar. Nada é gravado nem enviado (ver `speechLog`). */
export default function SpeechDiagnostics() {
  const preview = useSyncExternalStore(stay, () => isPreviewHost(window.location.hostname), () => false)
  return preview ? <Panel /> : null
}

function Panel() {
  const lines = useSyncExternalStore(watchSpeechLog, readSpeechLog, () => NO_LINES)
  const [warmUp, setWarmUp] = useState(readWarmUp)
  const safari = navigator.userAgent.match(/Version\/([\d.]+)/)?.[1]
  const latest = lines.at(-1)?.attempt ?? 0
  const shown = lines.filter((line) => line.attempt > latest - 3).slice(-22)

  return (
    <aside className="speech-diagnostics" aria-label="Diagnóstico do microfone, só na prévia">
      <p><strong>Diagnóstico, só nesta prévia</strong>{safari ? ` · Safari ${safari}` : ''}</p>
      <fieldset>
        <legend className="sr-only">Antes de ouvir</legend>
        {WARM_UPS.map(({ value, label }) => (
          <label key={value}>
            <input type="radio" name="speech-warm-up" checked={warmUp === value} onChange={() => { saveWarmUp(value); setWarmUp(value) }} /> {label}
          </label>
        ))}
      </fieldset>
      {shown.length ? (
        <ol role="list">
          {shown.map((line, index) => (
            <li key={index} data-first={line.at === 0 || undefined}>
              <span>{line.attempt}</span><span>{(line.at / 1000).toFixed(2)}s</span><span>{line.text}</span>
            </li>
          ))}
        </ol>
      ) : <p>Toque no microfone e fale. Os passos aparecem aqui.</p>}
    </aside>
  )
}
