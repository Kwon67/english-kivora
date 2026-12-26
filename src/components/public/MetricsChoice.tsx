'use client'

import { useState, useSyncExternalStore } from 'react'
import { metricsAllowed, metricsKey, watchMetrics } from '@/lib/metricsConsent'

export default function MetricsChoice() {
  const allowed = useSyncExternalStore(watchMetrics, metricsAllowed, () => false)
  const [failed, setFailed] = useState(false)
  return (
    <div className="my-6" id="metricas">
      <button className="rounded-full border px-5 py-3" type="button" onClick={() => {
        try {
          window.localStorage.setItem(metricsKey, allowed ? 'no' : 'yes')
          window.location.reload()
        } catch {
          setFailed(true)
        }
      }}>{allowed ? 'Desativar métricas opcionais' : 'Ativar métricas opcionais'}</button>
      {failed && <p role="alert">O navegador bloqueou a alteração.</p>}
    </div>
  )
}
