'use client'

import type { MouseEvent, ReactNode } from 'react'
import { Check, Loader2, Play, type LucideIcon } from 'lucide-react'
import { VOICES } from '@/lib/voices'

/** One part of a form on the paper: a dry icon, a serif title and the fields. */
export function Step({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <li className="ka-step">
      <h3><Icon size={20} strokeWidth={1.7} aria-hidden="true" />{title}</h3>
      <div className="ka-step-body">{children}</div>
    </li>
  )
}

/** A radio drawn as a card. It gives like rubber when picked (src/lib/elastic.ts). */
export function Choice({ name, value, icon: Icon, title, note, checked, onChoose }: {
  name: string; value: string; icon?: LucideIcon; title: string; note: string; checked: boolean; onChoose: () => void
}) {
  return (
    <label className="ka-choice" data-elastic-choice data-on={checked || undefined}>
      <input type="radio" name={name} value={value} checked={checked} onChange={onChoose} className="sr-only" />
      {Icon ? <Icon size={20} strokeWidth={1.7} aria-hidden="true" /> : null}
      <span><strong>{title}</strong><small>{note}</small></span>
      <span className="ka-choice-check" aria-hidden="true"><Check size={13} strokeWidth={2.6} /></span>
    </label>
  )
}

/** The three voices of the site, each one with a button to hear it. */
export function VoiceChoices({ name, value, previewing, onChange, onPreview }: {
  name: string; value: string; previewing: boolean; onChange: (voice: string) => void; onPreview: (event: MouseEvent, voice: string) => void
}) {
  return (
    <div className="ka-voices" role="radiogroup" aria-label="Voz dos áudios">
      {VOICES.map((voice) => (
        <div key={voice.id} className="ka-voice">
          <Choice name={name} value={voice.id} title={voice.name} note={voice.meta.replace(/^./, (letter) => letter.toUpperCase())} checked={value === voice.id} onChoose={() => onChange(voice.id)} />
          <button
            type="button"
            className="ka-icon ka-voice-play"
            onClick={(event) => { onChange(voice.id); onPreview(event, voice.id) }}
            disabled={previewing}
            aria-label={`Ouvir a voz ${voice.name}`}
          >
            {previewing && value === voice.id ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Play size={18} strokeWidth={1.75} aria-hidden="true" />}
          </button>
        </div>
      ))}
    </div>
  )
}
