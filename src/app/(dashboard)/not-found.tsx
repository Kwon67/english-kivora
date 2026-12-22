import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import GmStatus from '@/components/ui/GmStatus'

/** Dentro da conta, uma página que não existe continua com o menu do estudante, sem o cabeçalho do site público. */
export default function DashboardNotFound() {
  return (
    <GmStatus
      eyebrow="Página não encontrada"
      mark="404"
      title={<>Não achamos <em>esta página.</em></>}
      sub="O endereço não existe ou mudou de lugar. Suas lições continuam no início."
    >
      <Link href="/home" className="g-pill">
        Voltar ao início
        <ArrowRight size={17} aria-hidden="true" />
      </Link>
    </GmStatus>
  )
}
