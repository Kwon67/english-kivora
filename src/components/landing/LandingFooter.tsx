'use client'

import BrandMark from '@/components/ui/BrandMark'
import PushpinTearFooter from '@/components/ui/pushpin-tear-footer'
import { saveRegistrationEmail } from '@/features/auth/lib/registrationEmailDraft'
import styles from './LandingFooter.module.css'

const email = 'kivora.dev@outlook.com'
const contact = 'mailto:' + email

export default function LandingFooter({ year }: { year: number }) {
  return (
    <PushpinTearFooter
      id="rodape"
      contactId="contato"
      className={styles.poster}
      locale="pt-BR"
      brand="kivora."
      name="Kivora English"
      logo={<BrandMark compact tone="default" />}
      logoHref="#main-content"
      topHref="#main-content"
      sheet="var(--landing-surface-green)"
      sheetInk="var(--landing-primary)"
      paper="var(--landing-background-secondary)"
      paperInk="var(--landing-text-primary)"
      height="clamp(620px, 58vw, 760px)"
      fontSans="var(--landing-sans), sans-serif"
      seed={23}
      email={email}
      newsletter={{
        label: 'Comece seu cadastro gratuito',
        placeholder: 'Seu e-mail',
        submitLabel: 'Continuar para o cadastro',
        action: '/register',
      }}
      onSubscribe={saveRegistrationEmail}
      status={{ label: 'Fale com a Kivora', href: contact }}
      mark="A1 — C2"
      timeZone="America/Sao_Paulo"
      timeLabel="Brasília"
      socials={[
        { icon: 'globe', label: 'Explore os níveis de inglês', href: '#seu-caminho' },
        { icon: 'chat', label: 'Perguntas frequentes', href: '#faq' },
      ]}
      columns={[
        {
          title: 'Explore',
          links: [{ label: 'Como funciona', href: '#como-funciona' }, { label: 'Seu nível', href: '#seu-caminho' }],
          cta: { label: 'Praticar', href: '#practice-choose' },
        },
        {
          title: 'Sua conta',
          links: [{ label: 'Plano gratuito', href: '#precos' }, { label: 'Dúvidas', href: '#faq' }],
          cta: { label: 'Entrar', href: '/login' },
        },
      ]}
      sideLinks={[
        { icon: 'shield', label: 'Privacidade', href: '/privacy' },
        { icon: 'doc', label: 'Termos de uso', href: '/terms' },
      ]}
      chat={{ label: 'Enviar e-mail', href: contact }}
      copyright={'© ' + year + ' Kivora English'}
      credit=""
      handle={{ label: 'Criar conta grátis', href: '/register' }}
    />
  )
}
