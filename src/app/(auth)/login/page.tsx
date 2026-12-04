import type { Metadata } from 'next'
import Link from 'next/link'
import LoginFormClient from '@/components/auth/LoginFormClient'
import AuthShell from '@/components/auth/AuthShell'
import AuthSwitchLink from '@/components/auth/AuthSwitchLink'
import { studyReturnPath } from '@/features/auth/lib/studyReturnPath'

export const metadata: Metadata = {
  title: 'Entrar',
  description: 'Entre na sua conta do Kivora English para continuar seus estudos.',
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ confirmation?: string; next?: string }> }) {
  const { confirmation, next } = await searchParams
  return (
    <AuthShell
      eyebrow="Bom ter você de volta"
      title="Entrar"
      current="/login"
      description={
        <>
          Novo no Kivora? <AuthSwitchLink href="/register">Criar conta</AuthSwitchLink>
        </>
      }
    >
      {confirmation === 'check' && (
        <p role="status" className="mb-4">
          Se você já confirmou seu e-mail, entre com sua senha. Se o link expirou,{' '}
          <Link className="underline" href="/register/confirmacao">solicite outro link de confirmação</Link>.
        </p>
      )}
      <LoginFormClient returnTo={studyReturnPath(next)} />
    </AuthShell>
  )
}
