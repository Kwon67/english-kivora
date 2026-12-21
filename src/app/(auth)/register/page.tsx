import type { Metadata } from 'next'
import RegisterFormClient from '@/components/auth/RegisterFormClient'
import AuthShell from '@/components/auth/AuthShell'
import AuthSwitchLink from '@/components/auth/AuthSwitchLink'
import { shouldShowGoogleButton } from '@/features/auth/lib/googleAuth'

export const metadata: Metadata = {
  title: 'Criar conta',
  description:
    'Crie sua conta gratuita no Kivora English para começar sua rotina de estudos.',
}
export default async function RegisterPage() {
  const showGoogle = await shouldShowGoogleButton()
  return (
    <AuthShell
      eyebrow="Sua jornada começa aqui"
      title="Criar conta"
      current="/register"
      ownSheets
      description={
        <>
          Já tem uma conta? <AuthSwitchLink href="/login">Entrar</AuthSwitchLink>
        </>
      }
    >
      <RegisterFormClient showGoogle={showGoogle} />
    </AuthShell>
  )
}
