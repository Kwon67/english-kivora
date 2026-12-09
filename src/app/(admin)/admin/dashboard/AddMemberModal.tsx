'use client'

import styles from '@/features/admin/components/AdminWorkspace.module.css'

import { useState, useRef } from 'react'
import { Plus, X, Eye, EyeOff } from 'lucide-react'
import { createMember } from '@/app/actions'
import ModalPortal from '@/components/ui/ModalPortal'
import { useAnimatedDismiss } from '@/components/motion/useAnimatedDismiss'
import { useFocusTrap } from '@/hooks/useFocusTrap'
import { SIGNUP_MIN_PASSWORD_LENGTH } from '@/features/auth/lib/signupValidation'
import {
  fieldClass,
  fieldLabel,
  primaryBtn,
  sectionDivider,
} from '@/features/admin/lib/adminUi'

type AddMemberModalProps = {
  triggerClassName?: string
}

export default function AddMemberModal({ triggerClassName = primaryBtn }: AddMemberModalProps) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [showPass, setShowPass] = useState(false)
  const formRef = useRef<HTMLFormElement>(null)
  const modalRef = useRef<HTMLDivElement>(null)

  const dismiss = useAnimatedDismiss(modalRef)
  const close = () => dismiss(() => setOpen(false))

  useFocusTrap({ active: open, containerRef: modalRef, onClose: close })

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setPending(true)
    setError(null)
    setSuccess(false)

    const formData = new FormData(e.currentTarget)
    try {
      const res = await createMember(formData)
      if (res?.error) {
        setError(res.error)
      } else {
        setSuccess(true)
        formRef.current?.reset()
        setTimeout(() => {
          close()
          setSuccess(false)
        }, 1200)
      }
    } catch {
      setError('Erro inesperado no servidor')
    } finally {
      setPending(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => { setOpen(true); setError(null); setSuccess(false) }}
        className={triggerClassName}
      >
        <Plus className="h-4 w-4" strokeWidth={1.5} />
        Adicionar membro
      </button>

      {open && (
        <ModalPortal onClose={close}>
          <div
            ref={modalRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-member-title"
            className={`${styles.dialog} max-w-sm`}
          >
            <div className={`flex items-center justify-between px-6 py-4 ${sectionDivider}`}>
              <div>

                <h2 id="add-member-title" className="text-[26px] font-normal leading-tight tracking-[-0.01em] text-[var(--g-ink)]" style={{ fontFamily: 'var(--g-serif)' }}>
                  Novo membro
                </h2>
                <p className="mt-1 text-[13px] text-[var(--g-muted)]">
                  O email será gerado automaticamente
                </p>
              </div>
              <button
                type="button"
                onClick={close}
                className="grid h-10 min-h-10 w-10 shrink-0 place-items-center rounded-full border border-[var(--g-line-strong)] bg-transparent text-[var(--g-ink)] transition-colors hover:bg-[var(--g-sheet)]"
                aria-label="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6">
              <form ref={formRef} onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="new-username" className={`mb-2 block ${fieldLabel}`}>
                    Nome de usuário
                  </label>
                  <input
                    id="new-username"
                    name="username"
                    type="text"
                    required
                    minLength={3}
                    pattern="[a-z0-9_]+"
                    placeholder="ex: joao_silva"
                    autoComplete="off"
                    className={fieldClass}
                  />
                  <p className="mt-2 text-[13px] text-[var(--g-muted)]">
                    Só letras minúsculas, números e _
                  </p>
                </div>

                <div>
                  <label htmlFor="new-password" className={`mb-2 block ${fieldLabel}`}>
                    Senha
                  </label>
                  <div className="relative">
                    <input
                      id="new-password"
                      name="password"
                      type={showPass ? 'text' : 'password'}
                      required
                      minLength={SIGNUP_MIN_PASSWORD_LENGTH}
                      maxLength={72}
                      placeholder={`Mínimo ${SIGNUP_MIN_PASSWORD_LENGTH} caracteres`}
                      autoComplete="new-password"
                      className={`${fieldClass} pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass(v => !v)}
                      className="absolute right-1 top-1/2 flex min-h-11 min-w-11 -translate-y-1/2 items-center justify-center rounded-full text-[var(--g-muted)] transition-colors hover:text-[var(--g-ink)]"
                      aria-label={showPass ? 'Esconder senha' : 'Mostrar senha'}
                    >
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <p role="alert" className="rounded-2xl border border-error/25 bg-error-soft px-3.5 py-2.5 text-[13px] text-error">
                    {error}
                  </p>
                )}
                {success && (
                  <p role="status" className="rounded-2xl border border-[var(--g-line)] bg-[var(--g-lime-soft)] px-3.5 py-2.5 text-[13px] text-[var(--g-ink)]">
                    Membro criado com sucesso.
                  </p>
                )}

                <button
                  type="submit"
                  disabled={pending}
                  className={`${primaryBtn} w-full`}
                >
                  {pending ? 'Criando…' : 'Criar membro'}
                </button>
              </form>
            </div>
          </div>
        </ModalPortal>
      )}
    </>
  )
}
