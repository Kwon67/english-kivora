'use client'

import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Eye, EyeOff, UserPlus, X } from 'lucide-react'
import { createMember } from '@/app/actions'
import ModalPortal from '@/components/ui/ModalPortal'
import { useAnimatedDismiss } from '@/components/motion/useAnimatedDismiss'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { SIGNUP_MIN_PASSWORD_LENGTH } from '@/features/auth/lib/signupValidation'

export default function AddMemberModal() {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  /** The name of who was just created: the window says so before it closes by itself. */
  const [created, setCreated] = useState<string | null>(null)
  const [showPass, setShowPass] = useState(false)
  const modalRef = useRef<HTMLDivElement>(null)

  const dismiss = useAnimatedDismiss(modalRef)
  const closing = useRef<ReturnType<typeof setTimeout> | null>(null)
  const close = () => {
    if (closing.current) clearTimeout(closing.current)
    closing.current = null
    dismiss(() => { setOpen(false); setCreated(null) })
  }
  useEffect(() => () => { if (closing.current) clearTimeout(closing.current) }, [])

  useFocusTrap({ active: open, containerRef: modalRef, onClose: close })

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setPending(true)
    setError(null)

    const formData = new FormData(e.currentTarget)
    try {
      const res = await createMember(formData)
      if (res?.error) {
        setError(res.error)
      } else {
        setCreated(String(formData.get('username') ?? '').trim() || 'O membro')
        closing.current = setTimeout(close, 2200)
      }
    } catch {
      setError('Erro inesperado no servidor')
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <button type="button" onClick={() => { setOpen(true); setError(null); setCreated(null); setShowPass(false) }} className="g-pill">
        <UserPlus size={18} strokeWidth={1.75} aria-hidden="true" />
        Adicionar membro
      </button>

      {open && (
        <ModalPortal onClose={close}>
          <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="add-member-title" data-granola="dialog" className="gm-dialog ka-dialog relative my-auto w-full max-w-md">
            <button type="button" onClick={close} className="ka-icon ka-dialog-close" aria-label="Fechar"><X size={18} aria-hidden="true" /></button>
            {created ? (
              <div className="ka-done" role="status">
                <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="30" /><path d="m20 33 8.5 8.5L45 25" pathLength={1} /></svg>
                <h2 id="add-member-title" className="gm-dialog-title">{created} <em>já pode entrar.</em></h2>
                <p className="gm-dialog-copy">Membro criado com sucesso.</p>
              </div>
            ) : (
              <>
                <h2 id="add-member-title" className="gm-dialog-title">Novo <em>membro.</em></h2>
                <p className="gm-dialog-copy">Ele entra com esse nome e essa senha. O e-mail é gerado sozinho.</p>
                <form onSubmit={handleSubmit} className="ka-form">
                  <div className="ka-field">
                    <label htmlFor="new-username" className="gm-label">Nome de usuário</label>
                    <input
                      id="new-username" name="username" type="text" required minLength={3} pattern="[a-z0-9_]+" placeholder="ex: joao_silva"
                      autoComplete="off" autoCapitalize="none" spellCheck={false} aria-describedby="new-username-hint" className="gm-field"
                    />
                    <p id="new-username-hint" className="ka-hint">Só letras minúsculas, números e _</p>
                  </div>
                  <div className="ka-field">
                    <label htmlFor="new-password" className="gm-label">Senha</label>
                    <div className="ka-secret">
                      <input
                        id="new-password" name="password" type={showPass ? 'text' : 'password'} required minLength={SIGNUP_MIN_PASSWORD_LENGTH} maxLength={72}
                        placeholder={`Mínimo ${SIGNUP_MIN_PASSWORD_LENGTH} caracteres`} autoComplete="new-password" className="gm-field"
                      />
                      <button type="button" onClick={() => setShowPass(v => !v)} className="ka-icon" aria-label={showPass ? 'Esconder senha' : 'Mostrar senha'}>
                        {showPass ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                      </button>
                    </div>
                  </div>
                  {error && <p role="alert" className="ka-alert">{error}</p>}
                  <button type="submit" disabled={pending} className="g-pill ka-wide">
                    {pending ? 'Criando…' : 'Criar membro'}<ArrowRight size={18} aria-hidden="true" />
                  </button>
                </form>
              </>
            )}
          </div>
        </ModalPortal>
      )}
    </>
  )
}
