'use client'

import HydratedAuthForm from '@/components/auth/HydratedAuthForm'
import landing from '@/components/landing/kivora/KivoraLanding.module.css'
import { createClient } from '@/lib/supabase/client'
import { authSubmitBtn, softBtn } from '@/lib/brandUi'
import SignupCodeForm from './SignupCodeForm'
import ResendConfirmation from './ResendConfirmation'
import styles from './AuthShell.module.css'

import { type FormEvent, useEffect, useRef, useState } from 'react'
import { takeRegistrationEmail } from '@/features/auth/lib/registrationEmailDraft'
import Link from 'next/link'
import { AlertCircle, ArrowLeft, ArrowRight, Check, Eye, EyeOff, LoaderCircle, Mail } from 'lucide-react'
import { requestSignupVerification } from '@/app/signup-actions'
import { SIGNUP_MIN_PASSWORD_LENGTH } from '@/features/auth/lib/signupValidation'
import { landingInputClass , landingRadiusLg} from '@/lib/landingStyles'

function inputShellClass(hasTrailingIcon = false) {
  return [
    `Input self-stretch py-3 inline-flex justify-center items-start overflow-hidden w-full ${landingInputClass}`,
    hasTrailingIcon ? 'pl-4 pr-10' : 'px-4',
  ].join(' ')
}

/** 0 is empty; 1 is still short of the minimum, whatever it mixes; 2 to 4 add letters with digits, then symbols or length. */
function passwordLevel(value: string) {
  if (!value) return 0
  if (value.length < SIGNUP_MIN_PASSWORD_LENGTH) return 1
  let level = 2
  if (/[a-z]/i.test(value) && /\d/.test(value)) level++
  if (/[^a-z0-9]/i.test(value) || value.length >= SIGNUP_MIN_PASSWORD_LENGTH + 6) level++
  return level
}

const levelHint = [
  `Use pelo menos ${SIGNUP_MIN_PASSWORD_LENGTH} caracteres.`,
  `Ainda curta: use pelo menos ${SIGNUP_MIN_PASSWORD_LENGTH} caracteres.`,
  'Boa. Misture letras, números ou símbolos para ficar mais forte.',
  'Forte.',
  'Muito forte.',
]

const labelClass = 'cursor-pointer text-xs font-semibold leading-5 text-brand-secondary'
const inputClass =
  'w-full border-none bg-transparent p-0 font-body text-base font-normal text-brand-dark outline-none placeholder:text-brand-secondary focus:outline-none focus:ring-0'
const statusBaseClass = 'flex w-full items-start gap-3 rounded-container border px-4 py-3 text-sm font-medium'

export default function RegisterFormClient() {
  const submitLock = useRef(false)
  const [emailSelected, setEmailSelected] = useState(false)
  useEffect(() => {
    const draft = takeRegistrationEmail()
    if (draft) {
      setDetails({ email: draft, username: '' })
      setEmailSelected(true)
    }
  }, [])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [details, setDetails] = useState({ email: '', username: '' })
  const [awaitingConfirmation, setAwaitingConfirmation] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitLock.current) return
    submitLock.current = true

    setError(null)
    setLoading(true)
    const formData = new FormData(event.currentTarget)
    const username = String(formData.get('username') ?? '')
    const email = String(formData.get('email') ?? '')

    try {
      const result = await requestSignupVerification({
        username,
        email,
        password: String(formData.get('password') ?? ''),
        confirmPassword: String(formData.get('confirmPassword') ?? ''),
        website: String(formData.get('website') ?? ''),
      })
      if (!result.ok) {
        setError(result.error)
        return
      }
      setDetails({ username, email })
      setShowPassword(false)
      setShowConfirmPassword(false)
      setPassword('')
      setConfirmation('')
      setAwaitingConfirmation(true)
    } catch {
      setError('Não foi possível enviar o código. Tente novamente em instantes.')
    } finally {
      submitLock.current = false
      setLoading(false)
    }
  }

  const level = passwordLevel(password)
  const matches = confirmation.length > 0 && confirmation === password

  if (awaitingConfirmation) {
    return (
      <div className="flex w-full flex-col gap-4" data-testid="register-success">
        <div role="status" className={`flex w-full items-start gap-3 ${landingRadiusLg} border border-brand-dark bg-brand-accent px-4 py-3 text-sm text-brand-dark`}>
          <Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">Confirme seu e-mail</p>
            <p className="mt-1 leading-relaxed">
              Se você acabou de criar uma conta, digite o código enviado para
              {' '}<strong className="break-all">{details.email}</strong>.
            </p>
            <p className="mt-1 leading-relaxed">Já tinha conta? Entre com seu e-mail e senha.</p>
          </div>
        </div>
        <SignupCodeForm email={details.email} />
        <Link href="/login" className={landing.cta} data-cta="form">Ir para o login</Link>
        <ResendConfirmation email={details.email} />
        <button
          type="button"
          onClick={() => setAwaitingConfirmation(false)}
          className="inline-flex items-center gap-2 self-start text-sm font-semibold text-brand-secondary hover:text-brand-dark"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Corrigir e-mail ou tentar novamente
        </button>
      </div>
    )
  }

  async function continueWithGoogle() {
    if (submitLock.current) return
    submitLock.current = true
    setLoading(true)
    setError(null)
    try {
      const { error } = await createClient().auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: new URL('/auth/confirm', window.location.origin).href },
      })
      if (!error) return
    } catch {
      // Allow a retry after a network failure.
    }
    setError('Não foi possível acessar o Google. Tente novamente.')
    setLoading(false)
    submitLock.current = false
  }

  if (!emailSelected) return (
    <div className="grid w-full gap-3">
      {process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === 'true' && (
        <button type="button" className={authSubmitBtn} onClick={continueWithGoogle} disabled={loading}>
          {loading ? 'Abrindo Google…' : 'Continuar com Google'}
        </button>
      )}
      <button type="button" className={softBtn} disabled={loading} onClick={() => { setError(null); setEmailSelected(true) }}>
        <Mail size={18} aria-hidden="true" /> Criar conta com e-mail
      </button>
      <Link href="/register/confirmacao" className="product-text-link text-center">Já tenho um código de confirmação</Link>
      {error && <p role="alert">{error}</p>}
    </div>
  )

  return (
    <HydratedAuthForm onSubmit={handleSubmit} className="LoginForm flex w-full flex-col items-start justify-start gap-4">
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />

      <div className="flex w-full flex-col items-start gap-1.5">
        <label htmlFor="register-username" className={labelClass}>
          Nome de usuário (opcional)
        </label>
        <div className="relative flex w-full flex-col items-start">
          <div className={inputShellClass()}>
            <input
              id="register-username"
              name="username"
              defaultValue={details.username}
              minLength={3}
              maxLength={24}
              type="text"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Seu nome de usuário"
              data-testid="register-username"
              className={inputClass}
            />
          </div>
        </div>
      </div>

      <div className="flex w-full flex-col items-start gap-1.5">
        <label htmlFor="register-email" className={labelClass}>
          Email
        </label>
        <div className="relative flex w-full flex-col items-start">
          <div className={inputShellClass()}>
            <input
              id="register-email"
              name="email"
              defaultValue={details.email}
              maxLength={254}
              type="email"
              required
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="voce@exemplo.com"
              data-testid="register-email"
              className={inputClass}
            />
          </div>
        </div>
      </div>

      <div className="flex w-full flex-col items-start gap-1.5">
        <label htmlFor="register-password" className={labelClass}>
          Senha
        </label>
        <div className="relative flex w-full flex-col items-start">
          <div className={inputShellClass(true)}>
            <input
              id="register-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              placeholder="Crie uma senha"
              minLength={SIGNUP_MIN_PASSWORD_LENGTH}
              maxLength={72}
              aria-describedby="register-password-hint"
              onChange={(event) => setPassword(event.target.value)}
              data-testid="register-password"
              className={inputClass}
            />
          </div>
          <button
            type="button"
            onClick={() => setShowPassword((current) => !current)}
            className="absolute right-0 top-0 inline-flex h-12 items-center justify-start pr-3 text-brand-secondary hover:text-brand-dark focus:outline-none"
            aria-label={showPassword ? 'Esconder senha' : 'Mostrar senha'}
          >
            {showPassword ? <EyeOff className="h-5 w-5" strokeWidth={2} /> : <Eye className="h-5 w-5" strokeWidth={2} />}
          </button>
        </div>
      </div>

      <div className={styles.meter} data-level={level}>
        <div className={styles.meterBars} aria-hidden="true">
          {[1, 2, 3, 4].map((step) => <i key={step} data-on={level >= step || undefined} />)}
        </div>
        <p id="register-password-hint" aria-live="polite">{levelHint[level]}</p>
      </div>

      <div className="flex w-full flex-col items-start gap-1.5">
        <label htmlFor="register-confirm-password" className={labelClass}>
          Confirmar senha
        </label>
        <div className="relative flex w-full flex-col items-start">
          <div className={inputShellClass(true)}>
            <input
              id="register-confirm-password"
              name="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              placeholder="Repita sua senha"
              minLength={SIGNUP_MIN_PASSWORD_LENGTH}
              maxLength={72}
              onChange={(event) => setConfirmation(event.target.value)}
              data-testid="register-confirm-password"
              className={inputClass}
            />
          </div>
          <span className={styles.match} data-on={matches || undefined} aria-hidden="true"><Check size={14} strokeWidth={2.6} /></span>
          <button
            type="button"
            onClick={() => setShowConfirmPassword((current) => !current)}
            className="absolute right-0 top-0 inline-flex h-12 items-center justify-start pr-3 text-brand-secondary hover:text-brand-dark focus:outline-none"
            aria-label={showConfirmPassword ? 'Esconder confirmação de senha' : 'Mostrar confirmação de senha'}
          >
            {showConfirmPassword ? <EyeOff className="h-5 w-5" strokeWidth={2} /> : <Eye className="h-5 w-5" strokeWidth={2} />}
          </button>
        </div>
      </div>

      {error && (
        <div role="alert" className={`${statusBaseClass} border-error/30 bg-error-soft text-[var(--color-error)]`} data-testid="register-error">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        data-testid="register-submit"
        aria-busy={loading}
      >
        <span>{loading ? 'Enviando código…' : 'Criar conta'}</span>
        <span data-submit-icon aria-hidden="true">{loading ? <LoaderCircle size={20} /> : <ArrowRight size={22} />}</span>
      </button>

      <p className="w-full text-center text-xs leading-5 text-brand-secondary">
        Ao continuar, você concorda com os{' '}
        <Link href="/terms" prefetch={false} className="font-semibold text-brand-dark underline underline-offset-4">
          Termos de uso
        </Link>{' '}
        e a{' '}
        <Link href="/privacy" prefetch={false} className="font-semibold text-brand-dark underline underline-offset-4">
          Privacidade
        </Link>
        .
      </p>
    </HydratedAuthForm>
  )
}
