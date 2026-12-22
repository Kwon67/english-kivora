'use client'

import HydratedAuthForm from '@/components/auth/HydratedAuthForm'

import { useState } from 'react'
import { verifyMFA } from '@/app/actions'
import { logger } from '@/lib/logger'
import { ArrowRight, Loader2 } from 'lucide-react'
import { landingInputClass } from '@/lib/landingStyles'

interface MFAVerificationProps {
  factorId: string
  destination: string
}

export default function MFAVerification({ factorId, destination }: MFAVerificationProps) {
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError(null)

    try {
      const result = await verifyMFA(factorId, code)
      
      if (result.error) {
        setError(result.error)
      } else {
        logger.info('MFA verified successfully')
        window.location.replace(destination)
      }
    } catch (err: unknown) {
      setError('Erro ao verificar código. Tente novamente.')
      logger.error('MFA Error', { error: err instanceof Error ? err.message : String(err) })
    } finally {
      setLoading(false)
    }
  }

  return (
    <HydratedAuthForm onSubmit={handleVerify} className="LoginForm flex w-full flex-col gap-5">
      <div className="grid gap-[7px]">
        <label htmlFor="mfa-code">Código de 6 números</label>
        <div className={`Input w-full ${landingInputClass}`}>
          <input
            id="mfa-code"
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="one-time-code"
            placeholder="000000"
            value={code}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            className="w-full appearance-none border-0 bg-transparent px-4 text-center shadow-none outline-none"
            style={{ height: 52, font: '400 1.75rem/52px var(--k-serif)', letterSpacing: '.28em', textIndent: '.28em', fontVariantNumeric: 'tabular-nums' }}
            required
            autoFocus
          />
        </div>
      </div>
      {error && <p role="alert">{error}</p>}
      <button type="submit" disabled={loading || code.length !== 6}>
        {loading ? 'Verificando' : 'Verificar'}
        {loading ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <ArrowRight size={18} aria-hidden="true" />}
      </button>
      <p className="text-center text-[.9375rem] leading-normal">Sem acesso ao autenticador? Fale com quem administra o seu acesso.</p>
    </HydratedAuthForm>
  )
}
