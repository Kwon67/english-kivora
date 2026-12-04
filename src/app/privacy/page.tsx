import type { Metadata } from 'next'
import Link from 'next/link'
import GranolaFrame from '@/components/public/granola/GranolaFrame'
import GranolaHero from '@/components/public/granola/GranolaHero'
import GranolaStage from '@/components/public/granola/GranolaStage'
import styles from '@/components/public/granola/Granola.module.css'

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
  return <GranolaFrame>
    <GranolaHero kicker="Privacidade" title="Suas práticas, seus dados, seu ritmo">
      <p>Esta página resume como pensamos privacidade no Kivora English. Mantemos a coleta enxuta, usamos dados para personalização e protegemos seu histórico de aprendizado por design.</p>
    </GranolaHero>
    <GranolaStage scene="lake" variant="doc" labelledBy="page-title">
      <div className={styles.doc}>
        {practices.map((item, index) => (
          <section key={item.title} className={styles.item} data-rise>
            <span>{String(index + 1).padStart(2, '0')}</span><h2>{item.title}</h2><p>{item.description}</p>
          </section>
        ))}
        <section className={styles.item} data-rise>
          <span>{String(practices.length + 1).padStart(2, '0')}</span><h2>Contato</h2>
          <p>Para dúvidas sobre privacidade, <Link href="/contato">fale conosco</Link>.</p>
        </section>
      </div>
    </GranolaStage>
  </GranolaFrame>
}
