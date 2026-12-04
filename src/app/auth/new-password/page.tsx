import { cookies } from 'next/headers'
import AuthShell from '@/components/auth/AuthShell'
import NewPasswordForm from './form'

export default async function NewPasswordPage() {
  const jar = await cookies()
  return <AuthShell eyebrow="Conta" title="Definir nova senha" scene="field" sticker={{ en: 'Fresh start!', pt: 'Um novo começo!' }} description="Recuperação de acesso ao Kivora">
    <NewPasswordForm hasTicket={jar.has('kv-recovery-ticket')} />
  </AuthShell>
}
