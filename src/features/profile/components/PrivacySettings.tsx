'use client'

import { useEffect, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Download, Loader2, Trash2 } from 'lucide-react'
import { deleteAccountAction, exportUserDataAction } from '@/app/privacy-actions'
import { notify } from '@/lib/toast'

const CONFIRM_WORD = 'EXCLUIR'

/**
 * LGPD Art. 18 controls. Deletion is destructive and irreversible, so it asks for the word to
 * be typed rather than relying on a single click, and the button stays disabled until it matches.
 */
export default function PrivacySettings() {
  const router = useRouter()
  const [isExporting, startExport] = useTransition()
  const [isDeleting, startDelete] = useTransition()
  const [confirmation, setConfirmation] = useState('')
  const [showDelete, setShowDelete] = useState(false)
  const [exportFeedback, setExportFeedback] = useState<{ state: 'error' | 'success'; text: string } | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const deleteInput = useRef<HTMLInputElement>(null)
  const deleteTrigger = useRef<HTMLButtonElement>(null)
  const restoreFocus = useRef(false)

  useEffect(() => {
    if (showDelete) deleteInput.current?.focus()
    else if (restoreFocus.current) {
      restoreFocus.current = false
      deleteTrigger.current?.focus()
    }
  }, [showDelete])

  const canDelete = confirmation.trim().toUpperCase() === CONFIRM_WORD

  function handleExport() {
    setExportFeedback(null)
    startExport(async () => {
      const result = await exportUserDataAction()
      if (!result.success) {
        setExportFeedback({ state: 'error', text: result.error })
        return
      }

      // Built and downloaded in the browser so the payload never has to round-trip through a
      // storage bucket or an emailed link.
      const blob = new Blob([JSON.stringify(result.export, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `kivora-meus-dados-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(url)

      if (result.export.incomplete.length > 0) {
        setExportFeedback({ state: 'error', text: `Exportação parcial. Dados indisponíveis: ${result.export.incomplete.join(', ')}.` })
        return
      }

      setExportFeedback({ state: 'success', text: 'Exportação concluída. O arquivo foi baixado.' })
    })
  }

  function handleDelete() {
    setDeleteError('')
    startDelete(async () => {
      const result = await deleteAccountAction(confirmation)
      if (!result.success) {
        setDeleteError(result.error)
        return
      }

      notify.success('Conta excluída')
      router.replace('/')
    })
  }

  return (
    <section className="gm-settings-group" aria-labelledby="privacy-settings-title">
      <h2 id="privacy-settings-title" className="gm-h2">Seus <em>dados.</em></h2>
      <p className="gm-note">Baixe uma cópia dos seus dados ou solicite a exclusão da conta.</p>

      <div className="gm-settings-list">
        <div className="gm-setting">
          <div className="gm-setting-row">
            <div className="gm-setting-copy">
              <p className="gm-setting-title">Exportar meus dados</p>
              <p className="gm-setting-desc">Baixe um arquivo JSON com seu perfil, rotina, revisões e histórico.</p>
            </div>
            <button type="button" onClick={handleExport} disabled={isExporting} className="g-pill g-pill--ghost g-pill--small">
              {isExporting ? <Loader2 size={15} className="animate-spin motion-reduce:animate-none" /> : <Download size={15} />}
              {isExporting ? 'Preparando' : 'Exportar'}
            </button>
          </div>
          {exportFeedback && <p className="gm-feedback" role={exportFeedback.state === 'error' ? 'alert' : 'status'} data-state={exportFeedback.state}>{exportFeedback.text}</p>}
        </div>

        <div className="gm-setting gm-setting--danger">
          <div className="gm-setting-row">
            <div className="gm-setting-copy">
              <p className="gm-setting-title">Excluir minha conta</p>
              <p className="gm-setting-desc">Cancele a renovação antes. A exclusão encerra o acesso imediatamente, fecha pagamentos em aberto e apaga perfil e progresso. Não gera reembolso automático. Registros legais podem ser mantidos.</p>
            </div>
            {!showDelete ? (
              <button type="button" ref={deleteTrigger} onClick={() => setShowDelete(true)} className="gm-link gm-link--danger">
                Excluir conta
              </button>
            ) : null}
          </div>

          {showDelete ? (
            <div className="gm-delete-confirm">
              <label htmlFor="delete-confirmation" className="gm-label">
                Digite <strong>{CONFIRM_WORD}</strong> para confirmar
              </label>
              <input
                id="delete-confirmation"
                ref={deleteInput}
                type="text"
                value={confirmation}
                onChange={(event) => setConfirmation(event.target.value)}
                autoComplete="off"
                className="gm-field gm-code-field"
              />
              <div className="gm-delete-actions">
                <button type="button" onClick={handleDelete} disabled={!canDelete || isDeleting} className="g-pill g-pill--small g-pill--danger">
                  {isDeleting ? <Loader2 size={15} className="animate-spin motion-reduce:animate-none" /> : <Trash2 size={15} />}
                  Excluir permanentemente
                </button>
                <button
                  type="button"
                  onClick={() => {
                    restoreFocus.current = true
                    setDeleteError('')
                    setShowDelete(false)
                    setConfirmation('')
                  }}
                  disabled={isDeleting}
                  className="gm-link"
                >
                  Cancelar
                </button>
              </div>
              {deleteError && <p className="gm-feedback" role="alert" data-state="error">{deleteError}</p>}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  )
}
