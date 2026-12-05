import Link from 'next/link'
import GranolaFrame from '@/components/public/granola/GranolaFrame'
import GmStatus from '@/components/ui/GmStatus'
import RetryOfflineButton from '@/features/pwa/components/RetryOfflineButton'

export const dynamic = 'force-static'

export default function OfflinePage() {
  return (
    <GranolaFrame>
      <GmStatus
        eyebrow="Sem conexão"
        mark="off"
        title={<>Você está <em>offline.</em></>}
        sub="Quando a conexão voltar, tente carregar a página novamente. Você também pode voltar ao início."
        headingId="feedback-title"
      >
        <RetryOfflineButton />
        <Link href="/home" className="gm-link">Voltar ao início</Link>
      </GmStatus>
    </GranolaFrame>
  )
}
