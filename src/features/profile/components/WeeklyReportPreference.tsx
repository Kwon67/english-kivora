'use client'

import { useId, useRef, useState, useTransition } from 'react'
import { updateWeeklyReportPreferenceAction } from '@/app/actions'
import SettingsSwitch from '@/features/profile/components/SettingsSwitch'

type WeeklyReportPreferenceProps = {
  initialEnabled: boolean
  embedded?: boolean
}

export default function WeeklyReportPreference({ initialEnabled, embedded = false }: WeeklyReportPreferenceProps) {
  const lock = useRef(false)
  const feedbackId = useId()
  const [feedback, setFeedback] = useState<{ state: 'success' | 'error'; text: string } | null>(null)
  const [enabled, setEnabled] = useState(initialEnabled)
  const [isPending, startTransition] = useTransition()

  function handleToggle() {
    if (lock.current) return
    lock.current = true
    const previous = enabled
    const next = !previous
    setEnabled(next)
    setFeedback(null)
    startTransition(async () => {
      try {
        const result = await updateWeeklyReportPreferenceAction(next)
        if (!result.success) throw new Error(result.error || 'Não foi possível atualizar a preferência.')
        setFeedback({ state: 'success', text: next ? 'Relatório semanal ativado.' : 'Relatório semanal desativado.' })
      } catch {
        setEnabled(previous)
        setFeedback({ state: 'error', text: 'Não foi possível salvar. A preferência anterior foi mantida.' })
      } finally { lock.current = false }
    })
  }

  const content = (
    <div className="gm-setting">
      <div className="gm-setting-row">
        <div className="gm-setting-copy">
          <p className="gm-setting-title">Relatório semanal por email</p>
          <p className="gm-setting-desc">Todo domingo: cards estudados, precisão, sequência e nível.</p>
        </div>
        <SettingsSwitch
          checked={enabled}
          onChange={handleToggle}
          pending={isPending}
          aria-label="Receber relatório semanal por email"
          aria-describedby={feedback ? feedbackId : undefined}
        />
      </div>
      {feedback && <p id={feedbackId} className="gm-feedback" role={feedback.state === 'error' ? 'alert' : 'status'} data-state={feedback.state}>{feedback.text}</p>}
    </div>
  )

  if (embedded) return content

  return <section className="gm-settings-list">{content}</section>
}
