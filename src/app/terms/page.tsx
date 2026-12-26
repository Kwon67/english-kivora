import { supplierNotice } from '@/lib/legal'
import { contactEmail } from '@/lib/publicSite'
import { TERMS_VERSION } from '@/lib/legalVersions'
import Link from 'next/link'
import { PRO_PLAN } from '@/features/billing/lib/proPlan'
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

export const dynamic = 'force-dynamic'

export default function LegalPage() {
  const sections = [
    ['Quem oferece o serviço', supplierNotice()],
    ['Conta e uso pessoal', 'O Kivora English oferece exercícios, revisão, trilhas e acompanhamento de progresso. Use dados corretos, proteja suas credenciais e avise o atendimento se perder o acesso. Menores devem usar o serviço com acompanhamento do responsável. A contratação deve ser feita por pessoa maior de idade e capaz.'],
    ['Conteúdo e convivência', 'Você mantém seus direitos sobre o material que enviar e permite seu processamento para prestar o serviço. Publique apenas o que pode compartilhar. Não exponha dados de terceiros, assedie pessoas, revenda conteúdos ou tente acessar contas alheias. Podemos restringir abusos para proteger a comunidade. Você pode pedir revisão pelo atendimento.'],
    ['Prática com IA', 'O tutor e o Blitz com IA são recursos do Pro. Respostas podem conter erros e não certificam proficiência. O uso depende de conexão, disponibilidade dos fornecedores e dos limites informados no aplicativo. Não envie documentos, senhas ou dados sensíveis nos exercícios.'],
    ['Preço e renovação automática', `O Pro custa ${PRO_PLAN.priceLabel} por mês. Revise e corrija os dados na Stripe antes de confirmar. A primeira cobrança ocorre na contratação e as seguintes são mensais até o cancelamento. A liberação depende da confirmação do pagamento. Em caso de falha na renovação, a Stripe pode tentar novamente e o acesso Pro pode ser suspenso após três dias. O plano gratuito continua disponível.`],
    ['Cancelamento', 'Em Configurações, abra Assinatura para interromper futuras renovações, consultar faturas ou trocar o cartão. Salvo estorno, o acesso continua até o fim do período pago. Se não conseguir cancelar, peça pelo atendimento. Excluir o aplicativo não interrompe a assinatura.'],
    ['Arrependimento e reembolso', `Na contratação online, você pode desistir em até sete dias corridos da contratação ou do recebimento do serviço, conforme o caso, sem justificativa. Use “Desistir e solicitar reembolso” em Configurações ou escreva para ${contactEmail} com o e-mail da conta e a data da compra. Não é necessário cancelar antes. Confirmaremos o pedido e solicitaremos imediatamente a devolução integral pelo meio de pagamento original. O prazo do crédito depende da instituição financeira. O cancelamento comum não gera devolução proporcional automática. Permanecem os direitos legais em caso de falha, cobrança indevida ou outras hipóteses previstas em lei.`],
    ['Atendimento e documentos', 'Use o contato acima para solicitar comprovantes, documento fiscal, correções e suporte. Nunca envie o número completo do cartão ou código de segurança. A fatura da Stripe não substitui o documento fiscal aplicável.'],
    ['Mudanças e direitos', 'Comunicaremos mudanças relevantes antes de entrarem em vigor, inclusive alterações de preço para ciclos futuros. Você pode cancelar antes da renovação. Aplica-se a legislação brasileira, com os direitos do consumidor e o acesso ao foro competente, inclusive o de seu domicílio quando aplicável.'],
  ]
  return <GranolaFrame>
    <GranolaHero kicker="Termos de uso" title="Condições de uso e assinatura">
      <p>Versão {TERMS_VERSION}. Estas regras valem para o plano gratuito e o Kivora Pro. Guarde uma cópia pelo comando Imprimir do navegador.</p>
    </GranolaHero>
    <GranolaStage labelledBy="page-title">
      <div className={styles.doc}>
        {sections.map(([title, body], index) => (
          <section key={title} className={styles.item}>
            <span>{String(index + 1).padStart(2, '0')}</span>
            <h2>{title}</h2>
            <p>{body}</p>
          </section>
        ))}
      </div>
      <p><Link href="/contato">Atendimento</Link> · <Link href="/privacy">Política de privacidade</Link></p>
    </GranolaStage>
  </GranolaFrame>
}
