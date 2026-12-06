'use client'
import { useActionState } from 'react'
type Result = { success?: boolean; error?: string }
export default function LevelSelector({ englishLevel, action }: { englishLevel: string; action: (data: FormData) => Promise<Result> }) {
  const [state, submit, pending] = useActionState(async (_: Result, data: FormData) => {
    try { return await action(data) } catch { return { error: 'Não foi possível atualizar o nível. Tente novamente.' } }
  }, {})
  return <form action={submit} className="gm-admin-level">
    <label htmlFor="member-level" className="gm-admin-label">Nível de inglês</label>
    <p className="gm-note">Uma alteração manual fixa o nível de avaliação. O currículo continua respeitando as etapas já liberadas.</p>
    <div className="gm-admin-level-row">
      <select id="member-level" name="level" defaultValue={englishLevel} disabled={pending} className="gm-field">
        {['A1','A2','B1','B2','C1','C2'].map(level => <option key={level}>{level}</option>)}
      </select>
      <button type="submit" disabled={pending} className="g-pill g-pill--small">{pending ? 'Salvando…' : 'Salvar nível'}</button>
    </div>
    <p role="status" className="gm-note">{state.error || (state.success ? 'Nível atualizado.' : '')}</p>
  </form>
}
