'use client'

import { useState } from 'react'
import { enrollMFA, verifyMFA, unenrollMFA } from '@/app/actions'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { logger } from '@/lib/logger'
import { Key } from 'lucide-react'

interface MFAFactor {
  id: string
  status: string
  friendly_name?: string
}

export default function MFAEnrollment({
  initialFactors,
}: {
  initialFactors: MFAFactor[]
}) {
  const [factors, setFactors] = useState<MFAFactor[]>(initialFactors)
  const [enrollData, setEnrollData] = useState<{ id: string; totp: { secret: string } } | null>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [factorToDisable, setFactorToDisable] = useState<string | null>(null)

  const hasVerifiedFactor = factors.some((f) => f.status === 'verified')

  const startEnroll = async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await enrollMFA()
      setEnrollData(data)
    } catch (err: unknown) {
      setError('Erro ao iniciar cadastro 2FA.')
      logger.error('MFA Enrollment Start Error', { error: err instanceof Error ? err.message : String(err) })
    } finally {
      setLoading(false)
    }
  }

  const handleVerify = async () => {
    if (!enrollData) return
    setLoading(true)
    setError(null)
    try {
      const result = await verifyMFA(enrollData.id, code)
      if (result.error) {
        setError(result.error)
      } else {
        setFactors([...factors, { id: enrollData.id, status: 'verified', friendly_name: 'Authenticator' }])
        setEnrollData(null)
        setCode('')
        logger.info('MFA enrolled successfully')
      }
    } catch {
      setError('Erro ao verificar código.')
    } finally {
      setLoading(false)
    }
  }

  const handleUnenroll = async (factorId: string) => {
    setFactorToDisable(null)
    setLoading(true)
    try {
      await unenrollMFA(factorId)
      setFactors(factors.filter((f) => f.id !== factorId))
      logger.warn('MFA unenrolled')
    } catch {
      setError('Erro ao desativar 2FA.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="gm-setting" data-state={hasVerifiedFactor ? 'on' : 'off'}>
      <div className="gm-setting-row">
        <div className="gm-setting-copy">
          <p className="gm-setting-title">
            Verificação em duas etapas
            <span className="gm-setting-mark">{hasVerifiedFactor ? 'Ativa' : 'Desligada'}</span>
          </p>
          <p className="gm-setting-desc">
            {hasVerifiedFactor
              ? 'Ativa — protegida por autenticador.'
              : 'Adicione uma camada extra contra acessos não autorizados.'}
          </p>
        </div>

        {!hasVerifiedFactor && !enrollData ? (
          <button type="button" onClick={startEnroll} className="g-pill g-pill--small" disabled={loading}>
            Configurar
          </button>
        ) : null}
      </div>

      {enrollData && (
        <ol className="gm-mfa-steps">
          <li>
            <p className="gm-prompt-label">1. Escaneie ou use a chave secreta</p>
            <p className="gm-setting-desc">Use Google Authenticator, Microsoft Authenticator ou Authy. Copie a chave abaixo:</p>
            <code className="gm-secret">{enrollData.totp.secret}</code>
          </li>
          <li>
            <p className="gm-prompt-label">2. Confirme com o código gerado</p>
            <div className="gm-mfa-confirm">
              <input
                type="text"
                inputMode="numeric"
                aria-label="Código de verificação de seis dígitos"
                value={code}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                }
                placeholder="000000"
                className="gm-field gm-code-field"
              />
              <button
                type="button"
                onClick={handleVerify}
                disabled={loading || code.length !== 6}
                className="g-pill g-pill--small"
              >
                Confirmar
              </button>
            </div>
          </li>
        </ol>
      )}

      {hasVerifiedFactor && (
        <ul className="gm-factors">
          {factors
            .filter((f) => f.status === 'verified')
            .map((f) => (
              <li key={f.id}>
                <span><Key size={15} aria-hidden /> Autenticador TOTP ativo</span>
                <button
                  type="button"
                  onClick={() => setFactorToDisable(f.id)}
                  className="gm-link gm-link--danger"
                  disabled={loading}
                >
                  Desativar 2FA
                </button>
              </li>
            ))}
        </ul>
      )}

      {error && <p role="alert" className="gm-feedback" data-state="error">{error}</p>}

      {factorToDisable && (
        <ConfirmDialog
          title="Desativar 2FA"
          description="Tem certeza que deseja desativar a verificação em duas etapas?"
          confirmLabel="Desativar"
          variant="warning"
          onCancel={() => setFactorToDisable(null)}
          onConfirm={() => {
            void handleUnenroll(factorToDisable)
          }}
        />
      )}
    </div>
  )
}
