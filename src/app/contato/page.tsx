import { ArrowUpRight } from 'lucide-react'
import Image from 'next/image'
import type { Metadata } from 'next'
import PublicFrame from '@/components/public/PublicFrame'
import styles from '@/components/public/PublicFrame.module.css'
import { contactEmail } from '@/lib/publicSite'

export const metadata: Metadata = { title: 'Fale conosco', description: 'Entre em contato com a equipe da Kivora English por e-mail.' }

export default function ContactPage() {
  return <PublicFrame backHref="/#contato" backLabel="Voltar ao rodapé">
    <div className={styles.split}>
      <div>
        <h1>Fale conosco</h1>
        <p className={styles.description}>Tem uma dúvida sobre a Kivora ou precisa de ajuda com a sua conta? Escreva para a nossa equipe.</p>
        <p className={styles.contact}>{contactEmail}</p>
        <a href={'mailto:' + contactEmail} className={styles.action}>Enviar e-mail <ArrowUpRight size={18} aria-hidden="true" /></a>
      </div>
      <div className={styles.art}><Image src="/images/notebook.svg" width={932} height={850} alt="" unoptimized /></div>
    </div>
  </PublicFrame>
}
