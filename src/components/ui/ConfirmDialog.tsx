'use client'

import { useId, useRef } from 'react'
import ModalPortal from '@/components/ui/ModalPortal'
import { useAnimatedDismiss } from '@/components/motion/useAnimatedDismiss'
import { useFocusTrap } from '@/hooks/useFocusTrap'

type ConfirmDialogProps = {
  title: string
  description: string
  confirmLabel?: string
  cancelLabel?: string
  variant?: 'danger' | 'warning'
  surfaceClassName?: string
  onConfirm: () => void
  onCancel: () => void
}

export default function ConfirmDialog({
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  variant = 'danger',
  surfaceClassName = '',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const titleId = useId()
  const descriptionId = useId()
  const dialogRef = useRef<HTMLDivElement | null>(null)

  const dismiss = useAnimatedDismiss(dialogRef)
  const cancel = () => dismiss(onCancel)

  // This component is only mounted while the dialog is open, so the trap is always active.
  useFocusTrap({ active: true, containerRef: dialogRef, onClose: cancel })

  return (
    <ModalPortal onClose={cancel}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        data-variant={variant}
        data-granola="dialog"
        className={`workspace-confirmation gm-dialog relative my-auto w-full max-w-sm ${surfaceClassName}`}
      >
        <h2 id={titleId} className="gm-dialog-title">{title}</h2>
        <p id={descriptionId} className="gm-dialog-copy">{description}</p>
        <div className="gm-dialog-actions">
          <button type="button" onClick={cancel} className="g-pill g-pill--ghost g-pill--small">
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={() => dismiss(onConfirm)}
            className={`g-pill g-pill--small ${variant === 'danger' ? 'g-pill--danger' : 'g-pill--ink'}`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </ModalPortal>
  )
}
