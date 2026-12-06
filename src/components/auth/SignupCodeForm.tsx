'use client'

import { useRef, useState, type FormEvent } from 'react'
import { resendSignupConfirmation } from '@/app/signup-actions'
import { createClient } from '@/lib/supabase/client'
import { authInput } from '@/lib/brandUi'
import HydratedAuthForm from './HydratedAuthForm'

type Feedback = { role: 'alert' | 'status'; text: string }

export default function SignupCodeForm({ email }: { email?: string }) {
  const emailField = useRef<HTMLInputElement>(null)
  const locked = useRef(false)
  const [pending, setPending] = useState<'confirm' | 'resend' | null>(null)
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  function address() {
    return (email ?? emailField.current?.value ?? '').trim().toLowerCase()
  }

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (locked.current) return
    const fields = new FormData(event.currentTarget)
    locked.current = true
    setPending('confirm')
    setFeedback(null)
    try {
      const result = await createClient().auth.verifyOtp({
        type: 'signup',
        email: address(),
        token: String(fields.get('code')).trim(),
      })
      if (result.error || !result.data.session) {
        setFeedback({ role: 'alert', text: 'Código inválido ou expirado. Confira os dígitos ou solicite outro código.' })
      } else {
        window.location.assign('/onboarding')
      }
    } catch {
      setFeedback({ role: 'alert', text: 'Confira sua conexão e tente confirmar novamente.' })
    } finally {
      locked.current = false
      setPending(null)
    }
  }

  async function resend() {
    if (locked.current || (emailField.current && !emailField.current.reportValidity())) return
    locked.current = true
    setPending('resend')
    setFeedback(null)
    try {
      const result = await resendSignupConfirmation(address())
      setFeedback(result.ok
        ? { role: 'status', text: 'Se a conta aguarda confirmação, você receberá um novo código. Confira também o spam.' }
        : { role: 'alert', text: result.error })
    } catch {
      setFeedback({ role: 'alert', text: 'Confira sua conexão e tente solicitar o código novamente.' })
    } finally {
      locked.current = false
      setPending(null)
    }
  }

  return <HydratedAuthForm onSubmit={confirm} className="grid w-full gap-3">
    {!email && <label className="grid w-full gap-2">E-mail do cadastro
      <input ref={emailField} className={authInput} name="email" type="email" autoComplete="email"
        maxLength={254} readOnly={pending !== null} onChange={() => setFeedback(null)} required />
    </label>}
    <label className="grid w-full gap-2">Código de confirmação
      <input className={authInput} name="code" inputMode="numeric" autoComplete="one-time-code"
        pattern="[0-9]{6,10}" minLength={6} maxLength={10} required />
    </label>
    {feedback && <p role={feedback.role}>{feedback.text}</p>}
    <button type="submit" disabled={pending !== null}>
      {pending === 'confirm' ? 'Confirmando…' : 'Confirmar cadastro'}
    </button>
    <button type="button" className="product-text-link min-h-11 self-center" disabled={pending !== null} onClick={resend}>
      {pending === 'resend' ? 'Solicitando…' : 'Reenviar código de confirmação'}
    </button>
  </HydratedAuthForm>
}
