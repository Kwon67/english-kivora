import Link from 'next/link'

const linkClass = 'font-semibold text-brand-dark underline underline-offset-4'

export default function AuthTerms({ lead }: { lead: string }) {
  return (
    <p className="w-full text-center text-xs leading-5 text-brand-secondary">
      {lead}, você concorda com os{' '}
      <Link href="/terms" prefetch={false} className={linkClass}>Termos de uso</Link>{' '}
      e declara ter lido a{' '}
      <Link href="/privacy" prefetch={false} className={linkClass}>Política de privacidade</Link>.
    </p>
  )
}
