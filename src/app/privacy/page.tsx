import type { Metadata } from 'next'
import Link from 'next/link'
import PublicFrame from '@/components/public/PublicFrame'
import styles from '@/components/public/PublicFrame.module.css'

export const metadata: Metadata = {
  title: {
    absolute: 'Privacidade | Kivora English',
  },
  description: 'Práticas de privacidade e segurança da Kivora English.',
}

const practices = [
  {
    title: 'Dados de estudo',
    description:
      'Usamos suas respostas, progresso e preferências apenas para personalizar a experiência de aprendizado dentro da plataforma.',
  },
  {
    title: 'IA ética',
    description:
      'Textos, áudios e interações de estudo não são usados para treinar modelos públicos. O objetivo é corrigir, adaptar e melhorar suas sessões.',
  },
  {
    title: 'Controle da conta',
    description:
      'Você pode alterar dados de perfil, revisar preferências e cancelar planos quando quiser pelas configurações da conta.',
  },
  {
    title: 'Segurança',
    description:
      'Mantemos backups do histórico de progresso e restringimos acesso operacional aos dados necessários para suporte e funcionamento do produto.',
  },
]

export default function PrivacyPage() {
  return <PublicFrame backHref="/#como-funciona" backLabel="Voltar para a landing">
    <article className={styles.article}>
      <header>
        <p className={styles.kicker}>Privacidade</p>
        <h1>Suas práticas, seus dados, seu ritmo</h1>
        <p>Esta página resume como pensamos privacidade no Kivora English. Mantemos a coleta enxuta, usamos dados para personalização e protegemos seu histórico de aprendizado por design.</p>
      </header>
      {practices.map(item => <section key={item.title}><h2>{item.title}</h2><p>{item.description}</p></section>)}
      <section><h2>Contato</h2><p>Para dúvidas sobre privacidade, <Link href="/contato">fale conosco</Link>.</p></section>
    </article>
  </PublicFrame>
}
