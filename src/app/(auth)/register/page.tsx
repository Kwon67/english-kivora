import type { Metadata } from 'next'
import Link from 'next/link'
import RegisterFormClient from '@/components/auth/RegisterFormClient'
import AuthShell from '@/components/auth/AuthShell'

export const metadata: Metadata = {
  title: 'Criar conta | Kivora English',
  description:
    'Crie sua conta gratuita no Kivora English para começar sua rotina de estudos.',
}
export default function RegisterPage() {
  return (
    <AuthShell
      eyebrow="Sua jornada começa aqui"
      title="Criar conta"
      scene="field"
      current="/register"
      sticker={{ en: 'Hello!', pt: 'Olá!' }}
      description={
        <>
          Já tem uma conta? <Link href="/login">Entrar</Link>
        </>
      }


    >
      <RegisterFormClient />
    </AuthShell>
  )
}
