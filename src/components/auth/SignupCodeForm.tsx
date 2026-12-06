'use client'

import { useState, type FormEvent } from 'react'
import { createClient } from '@/lib/supabase/client'
import { authInput, authSubmitBtn } from '@/lib/brandUi'
import HydratedAuthForm from './HydratedAuthForm'

export default function SignupCodeForm({ email }: { email?: string }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    const fields = new FormData(event.currentTarget)
    setBusy(true)
    setError('')
    try {
      const result = await createClient().auth.verifyOtp({
        type: 'signup',
        email: (email ?? String(fields.get('email'))).trim().toLowerCase(),
        token: String(fields.get('code')).trim(),
      })
      if (result.error || !result.data.session) {
        setError('Código inválido ou expirado. Confira os dígitos ou solicite outro código.')
      } else {
        window.location.assign('/onboarding')
      }
    } catch {
      setError('Confira sua conexão e tente confirmar novamente.')
    } finally {
      setBusy(false)
    }
  }

  return <HydratedAuthForm onSubmit={confirm} className="grid w-full gap-3">
    {!email && <label className="grid w-full gap-2">E-mail do cadastro
      <input className={authInput} name="email" type="email" autoComplete="email" required />
    </label>}
    <label className="grid w-full gap-2">Código de confirmação
      <input className={authInput} name="code" inputMode="numeric" autoComplete="one-time-code"
        pattern="[0-9]{6,10}" minLength={6} maxLength={10} required />
    </label>
    {error && <p role="alert">{error}</p>}
    <button className={authSubmitBtn} disabled={busy}>{busy ? 'Confirmando…' : 'Confirmar cadastro'}</button>
  </HydratedAuthForm>
}
