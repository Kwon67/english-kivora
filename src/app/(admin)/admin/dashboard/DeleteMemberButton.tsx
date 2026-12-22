'use client'

import { useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { Trash2 } from 'lucide-react'
import { deleteMember } from '@/app/actions'
import ConfirmDialog from '@/components/ui/ConfirmDialog'
import { notify } from '@/lib/toast'

export default function DeleteMemberButton({
  userId,
  username,
  iconOnly = false,
}: {
  userId: string
  username: string
  /** A quiet trash icon, for a row of the members' list. */
  iconOnly?: boolean
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)

  const handleConfirm = async () => {
    setConfirmOpen(false)
    setPending(true)
    setError(null)
    try {
      const res = await deleteMember(userId)
      if (res?.error) {
        notify.error('Verifique os campos')
        setError(res.error)
      } else if (res?.success) {
        notify.success('Membro removido.')
        if (pathname === `/admin/members/${userId}`) router.replace('/admin/members')
        else router.refresh()
      }
    } catch {
      notify.error('Verifique os campos')
      setError('Erro inesperado')
    } finally {
      setPending(false)
    }
  }

  return (
    <span className="ka-remove">
      {error && <span role="alert" className="ka-remove-error">{error}</span>}
      <button
        type="button"
        onClick={(event) => { event.currentTarget.focus(); setConfirmOpen(true) }}
        disabled={pending}
        className={iconOnly ? 'ka-icon ka-icon--danger' : 'g-pill g-pill--ghost g-pill--small ka-danger'}
        title={`Remover ${username}`}
      >
        <Trash2 size={17} strokeWidth={1.7} aria-hidden="true" />
        {iconOnly ? <span className="sr-only">{pending ? 'Removendo…' : 'Remover'} {username}</span> : pending ? 'Removendo…' : 'Remover membro'}
      </button>
      {confirmOpen && (
        <ConfirmDialog
          title="Remover membro"
          description={`Tem certeza que deseja remover "${username}"? Os dados e as lições dele serão apagados. Esta ação não pode ser desfeita.`}
          confirmLabel="Remover"
          onCancel={() => setConfirmOpen(false)}
          onConfirm={handleConfirm}
        />
      )}
    </span>
  )
}
