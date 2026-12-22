'use client'
import { useActionState, useState } from 'react'
import { ArrowRight } from 'lucide-react'

type Result = { success?: boolean; error?: string }
const LEVELS = [['A1', 'Iniciante'], ['A2', 'Básico'], ['B1', 'Intermediário'], ['B2', 'Intermediário superior'], ['C1', 'Avançado'], ['C2', 'Proficiente']] as const

export default function LevelSelector({ englishLevel, action }: { englishLevel: string; action: (data: FormData) => Promise<Result> }) {
  const [level, setLevel] = useState(englishLevel)
  const [state, submit, pending] = useActionState(async (_: Result, data: FormData) => {
    try { return await action(data) } catch { return { error: 'Não foi possível atualizar o nível. Tente novamente.' } }
  }, {})
  return <form action={submit} className="ka-level" aria-busy={pending}>
    {/* React resets the radios after the action; the choice travels in a field of its own. */}
    <input type="hidden" name="level" value={level} />
    <fieldset disabled={pending}>
      <legend className="k-title k-title--sm">Nível <em>de inglês.</em></legend>
      <p className="k-line">Mudar aqui fixa o nível de avaliação. A trilha continua respeitando as etapas já liberadas.</p>
      <div className="ka-level-track">
        {LEVELS.map(([code, name]) => (
          <label key={code} data-elastic-choice data-on={level === code || undefined} title={name}>
            <input type="radio" name="level-choice" value={code} checked={level === code} onChange={() => setLevel(code)} className="sr-only" aria-label={`${code}, ${name}`} />
            <span aria-hidden="true">{code}</span>
          </label>
        ))}
      </div>
      <p className="ka-hint">{LEVELS.find(([code]) => code === level)?.[1]}</p>
    </fieldset>
    <div className="gm-actions">
      <button type="submit" disabled={pending || level === englishLevel && !state.error} className="g-pill">{pending ? 'Salvando…' : 'Salvar nível'}<ArrowRight size={18} aria-hidden="true" /></button>
      <p role="status" className="ka-hint" data-tone={state.error ? 'error' : undefined}>{state.error || (state.success ? 'Nível atualizado.' : '')}</p>
    </div>
  </form>
}
