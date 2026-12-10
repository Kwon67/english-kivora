import type { LucideIcon } from 'lucide-react'

/** Ícone do assunto de uma linha de lista, solto, sem número e sem fundo colorido. */
export default function TopicMark({ icon: Icon, className = 'gm-row-index' }: { icon: LucideIcon; className?: string }) {
  return <span className={className} aria-hidden="true"><Icon size={18} strokeWidth={1.75} /></span>
}
