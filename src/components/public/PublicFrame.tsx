import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import BrandMark from '@/components/ui/BrandMark'
import { publicFonts } from './publicFonts'
import styles from './PublicFrame.module.css'

export default function PublicFrame({ children, backHref = '/', backLabel = 'Voltar ao início' }: {
  children: ReactNode
  backHref?: string
  backLabel?: string
}) {
  return <div className={`${publicFonts} ${styles.frame}`}>
    <header className={styles.header}>
      <nav aria-label="Navegação principal" className={styles.nav}>
        <Link href="/" aria-label="Kivora English, início"><BrandMark compact /></Link>
        <Link href={backHref}><ArrowLeft size={16} aria-hidden="true" />{backLabel}</Link>
      </nav>
    </header>
    <main id="main-content" className={styles.main}>{children}</main>
    <footer className={styles.footer}>
      <span>Kivora English</span>
      <nav aria-label="Informações"><Link href="/contato">Fale conosco</Link><Link href="/privacy">Privacidade</Link><Link href="/terms">Termos de uso</Link></nav>
    </footer>
  </div>
}
