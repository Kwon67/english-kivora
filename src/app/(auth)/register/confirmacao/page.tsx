import Link from 'next/link'
import AuthShell from '@/components/auth/AuthShell'
import SignupCodeForm from '@/components/auth/SignupCodeForm'
import ResendConfirmation from '@/components/auth/ResendConfirmation'

export const metadata = { title: 'Confirmação de e-mail' }

export default function ConfirmationPage() {
  return <AuthShell eyebrow="Acesso à conta" title="Confirmar e-mail"
    description="Digite o código recebido por e-mail para confirmar sua conta.">
    <SignupCodeForm />
    <ResendConfirmation />
    <Link href="/login" className="product-text-link">Voltar ao login</Link>
  </AuthShell>
}
