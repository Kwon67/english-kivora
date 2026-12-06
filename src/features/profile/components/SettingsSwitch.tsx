'use client'

import { Loader2 } from 'lucide-react'

type SettingsSwitchProps = {
  checked: boolean
  onChange: () => void
  disabled?: boolean
  pending?: boolean
  'aria-label'?: string
  'aria-describedby'?: string
}

/** Ink track, lime thumb that springs across. Only the thumb's transform moves. */
export default function SettingsSwitch({
  checked,
  onChange,
  disabled = false,
  pending = false,
  'aria-label': ariaLabel,
  'aria-describedby': describedBy,
}: SettingsSwitchProps) {
  return (
    <button
      type="button"
      onClick={() => { if (!pending) onChange() }}
      disabled={disabled}
      aria-disabled={pending || undefined}
      aria-busy={pending}
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      aria-describedby={describedBy}
      className="gm-switch"
      data-checked={checked}
    >
      <span aria-hidden="true" className="gm-switch-thumb">
        {pending && <Loader2 size={12} className="animate-spin motion-reduce:animate-none" />}
      </span>
    </button>
  )
}
