import type { Metadata } from 'next'
import GranolaFrame from '@/components/public/granola/GranolaFrame'
import GranolaHero from '@/components/public/granola/GranolaHero'
import GranolaStage from '@/components/public/granola/GranolaStage'
import styles from '@/components/public/granola/Granola.module.css'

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
    title: 'Arrependimento e reembolso',
    description:
      'Na primeira assinatura do Kivora Pro, você pode desistir em até 7 dias da compra e recebe de volta o valor pago, sem precisar explicar o motivo. Basta cancelar em Configurações e pedir o reembolso pelo nosso contato. Depois desses 7 dias, e nas renovações mensais, o cancelamento interrompe as próximas cobranças e o Pro segue liberado até o fim do mês já pago, sem devolução proporcional. O reembolso é feito pela Stripe, no mesmo meio de pagamento usado na compra.',
  },
  {
    title: 'Conteúdo e IA',
    description:
      'As respostas geradas por IA ajudam na prática e correção, mas devem ser usadas como apoio ao estudo, não como avaliação oficial de proficiência.',
  },
]

export default function TermsPage() {
  return <GranolaFrame>
    <GranolaHero kicker="Termos de uso" title="Regras simples para aprender melhor">
      <p>Estes termos resumem as condições principais para usar o Kivora English. O objetivo é manter a experiência clara, segura e focada em aprendizado.</p>
    </GranolaHero>
    <GranolaStage labelledBy="page-title">
      <div className={styles.doc}>
        {terms.map((item, index) => (
          <section key={item.title} className={styles.item} data-rise>
            <span>{String(index + 1).padStart(2, '0')}</span><h2>{item.title}</h2><p>{item.description}</p>
          </section>
        ))}
      </div>
    </GranolaStage>
  </GranolaFrame>
}
