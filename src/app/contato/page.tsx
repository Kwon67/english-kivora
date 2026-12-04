import { ArrowUpRight } from 'lucide-react'
import type { Metadata } from 'next'
import GranolaFrame from '@/components/public/granola/GranolaFrame'
import GranolaHero from '@/components/public/granola/GranolaHero'
import GranolaStage from '@/components/public/granola/GranolaStage'
import CopyEmail from '@/components/public/granola/CopyEmail'
import landing from '@/components/landing/kivora/KivoraLanding.module.css'
import styles from '@/components/public/granola/Granola.module.css'
import { contactEmail } from '@/lib/publicSite'

export const metadata: Metadata = { title: 'Fale conosco', description: 'Entre em contato com a equipe da Kivora English por e-mail.' }

export default function ContactPage() {
  return <GranolaFrame>
    <GranolaHero kicker="Contato" title="Fale conosco" id="contact-title">
      <p>Tem uma dúvida sobre a Kivora ou precisa de ajuda com a sua conta? Escreva para a nossa equipe.</p>
    </GranolaHero>
    <GranolaStage variant="card" labelledBy="contact-title">
      <p className={styles.mail}>{contactEmail}</p>
      <div className={styles.actions}>
        <a href={'mailto:' + contactEmail} className={landing.cta} data-cta="form" data-magnetic>Enviar e-mail <ArrowUpRight size={18} aria-hidden="true" /></a>
        <CopyEmail email={contactEmail} />
      </div>
    </GranolaStage>
  </GranolaFrame>
}
