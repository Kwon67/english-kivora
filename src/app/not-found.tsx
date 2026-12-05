import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import GranolaFrame from '@/components/public/granola/GranolaFrame'
import GmStatus from '@/components/ui/GmStatus'

export default function NotFound() {
  return (
    <GranolaFrame>
      <GmStatus
        eyebrow="Erro 404"
        mark="404"
        title={<>Página não <em>encontrada.</em></>}
        sub="O endereço acessado não existe ou foi movido."
        headingId="feedback-title"
      >
        <Link href="/home" className="g-pill">
          Voltar ao início
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
        <Link href="/" className="gm-link">Conhecer o Kivora</Link>
      </GmStatus>
    </GranolaFrame>
  )
}
