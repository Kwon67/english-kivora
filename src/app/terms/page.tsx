import type { Metadata } from 'next'
import PublicFrame from '@/components/public/PublicFrame'
import styles from '@/components/public/PublicFrame.module.css'

export const metadata: Metadata = {
  title: {
    absolute: 'Termos de uso | Kivora English',
  },
  description: 'Termos de uso da Kivora English.',
}

const terms = [
  {
    title: 'Uso da plataforma',
    description:
      'Você pode usar o Kivora English para estudar inglês, praticar com IA, revisar vocabulário e acompanhar seu progresso individual.',
  },
  {
    title: 'Conta e segurança',
    description:
      'Mantenha seus dados de acesso protegidos. Atividades feitas na sua conta são de sua responsabilidade.',
  },
  {
    title: 'Planos e cancelamento',
    description:
      'Recursos gratuitos e pagos podem variar conforme o plano. Assinaturas podem ser canceladas conforme as opções disponíveis na conta.',
  },
  {
    title: 'Conteúdo e IA',
    description:
      'As respostas geradas por IA ajudam na prática e correção, mas devem ser usadas como apoio ao estudo, não como avaliação oficial de proficiência.',
  },
]

export default function TermsPage() {
  return <PublicFrame backHref="/register" backLabel="Voltar para criar conta">
    <article className={styles.article}>
      <header>
        <p className={styles.kicker}>Termos de uso</p>
        <h1>Regras simples para aprender melhor</h1>
        <p>Estes termos resumem as condições principais para usar o Kivora English. O objetivo é manter a experiência clara, segura e focada em aprendizado.</p>
      </header>
      {terms.map(item => <section key={item.title}><h2>{item.title}</h2><p>{item.description}</p></section>)}
    </article>
  </PublicFrame>
}
