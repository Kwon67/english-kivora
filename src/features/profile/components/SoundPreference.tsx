'use client'

import SettingsSwitch from '@/features/profile/components/SettingsSwitch'
import { feedback } from '@/lib/feedback'
import { setSoundOn, useSoundOn } from '@/lib/sound/soundPreference'

/** Os sons de acerto, erro e conclusão. As frases em inglês não passam por aqui. */
export default function SoundPreference() {
  const on = useSoundOn()

  function toggle() {
    setSoundOn(!on)
    if (!on) feedback.finale()
  }

  return (
    <div className="gm-setting">
      <div className="gm-setting-row">
        <div className="gm-setting-copy">
          <p className="gm-setting-title">Sons das respostas</p>
          <p className="gm-setting-desc">O bambu que toca quando você acerta, erra ou termina. O áudio das frases continua. Vale neste aparelho.</p>
        </div>
        <SettingsSwitch checked={on} onChange={toggle} aria-label="Tocar os sons das respostas" />
      </div>
    </div>
  )
}
