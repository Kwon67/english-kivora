import type { Metadata } from 'next'
import RegisterFormClient from '@/components/auth/RegisterFormClient'
import AuthShell from '@/components/auth/AuthShell'
import AuthSwitchLink from '@/components/auth/AuthSwitchLink'

export const metadata: Metadata = {
  title: 'Criar conta',
  description:
    'Crie sua conta gratuita no Kivora English para começar sua rotina de estudos.',
}
export default function RegisterPage() {
  return (
    <AuthShell
      eyebrow="Sua jornada começa aqui"
      title="Criar conta"
      current="/register"
      description={
        <>
          Já tem uma conta? <AuthSwitchLink href="/login">Entrar</AuthSwitchLink>
        </>
      }
    >
      <RegisterFormClient />
    </AuthShell>
  )
}
