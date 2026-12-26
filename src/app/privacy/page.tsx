import { supplierNotice } from '@/lib/legal'
import { contactEmail } from '@/lib/publicSite'
import { PRIVACY_VERSION } from '@/lib/legalVersions'
import MetricsChoice from '@/components/public/MetricsChoice'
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

export const dynamic = 'force-dynamic'

export default function LegalPage() {
  const sections = [
    ['Controlador e contato', supplierNotice()],
    ['Conta e aprendizado', 'Para criar sua conta e prestar o serviço, tratamos e-mail, identificador, perfil, preferências, nível, respostas, materiais enviados, atividade e progresso. No login com Google, recebemos os dados de identificação autorizados. Nome de usuário, avatar e pontuação podem aparecer em rankings. Administradores autorizados podem acompanhar o desempenho.'],
    ['Voz e inteligência artificial', 'Quando você usa a fala, o microfone depende da permissão do dispositivo. Áudio e transcrições podem ser processados pelo serviço de reconhecimento do navegador. Enviamos textos e contexto dos exercícios à Groq para gerar respostas e correções. Recursos de voz podem usar Microsoft Azure e ElevenLabs. Evite informações sensíveis. Você pode revogar a permissão do microfone e continuar os exercícios de texto.'],
    ['Assinatura e obrigações legais', 'Para executar a assinatura, enviamos à Stripe identificadores e, quando disponível, e-mail. A Stripe coleta dados de pagamento em sua própria página. Registramos os identificadores de compra, plano, valor, aceite e situação da assinatura. Não guardamos o número completo do cartão nem o código de segurança. Dados fiscais podem ser tratados para cumprir a lei e compartilhados com contabilidade e autoridades quando exigido.'],
    ['Infraestrutura e segurança', 'Vercel e Supabase apoiam a hospedagem, autenticação e banco de dados. Usamos Resend para e-mails e serviços de notificações quando ativadas. Por interesse legítimo em proteger contas e prevenir fraude, podemos registrar IP, horário e eventos técnicos, restringir tentativas e investigar incidentes. Podemos preservar provas para o exercício regular de direitos.'],
    ['Armazenamento e métricas', 'Cookies e armazenamento local mantêm sua sessão, preferências e recursos offline. Com sua autorização neste navegador, a Vercel mede visitas e cliques e o PostHog pode associar eventos de uso ao identificador da conta. Essa escolha é opcional, pode ser alterada abaixo e não afeta o plano.'],
    ['Transferências e retenção', 'Fornecedores podem processar dados fora do Brasil, inclusive nos EUA. Essas transferências devem observar os mecanismos previstos na LGPD. Mantemos o perfil e histórico enquanto a conta estiver ativa. Após a exclusão, registros necessários para obrigações legais, segurança ou defesa de direitos podem permanecer enquanto a finalidade ou o prazo legal exigir, inclusive em cópias de segurança até sua substituição.'],
    ['Crianças e adolescentes', 'O melhor interesse de crianças e adolescentes deve prevalecer. Responsáveis podem pedir informações, correção ou exclusão pelo contato acima. Não envie documentos de menores sem orientação do atendimento.'],
    ['Seus direitos', `Em Configurações, você pode exportar dados de estudo e solicitar exclusão. Escreva para ${contactEmail} para confirmação, acesso completo, correção, portabilidade, informações sobre compartilhamento, oposição, revisão de decisões automatizadas, anonimização, bloqueio, eliminação ou revogação do consentimento. Podemos verificar sua identidade. Você também pode recorrer à ANPD e aos órgãos de defesa do consumidor.`],
  ]
  return <GranolaFrame>
    <GranolaHero kicker="Política de privacidade" title="Como usamos seus dados">
      <p>Versão {PRIVACY_VERSION}. Aqui você encontra as finalidades do tratamento, os fornecedores envolvidos e as opções para exercer seus direitos.</p>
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
      <MetricsChoice />
      <p><Link href="/contato">Atendimento</Link> · <Link href="/terms">Termos de uso</Link></p>
    </GranolaStage>
  </GranolaFrame>
}
