import type { ReactNode } from 'react'
import LandingNavigation from '@/components/landing/LandingNavigation'
import Footer from '@/components/landing/kivora/Footer'
import LandingMotion from '@/components/landing/kivora/LandingMotion'
import landing from '@/components/landing/kivora/KivoraLanding.module.css'
import page from '@/components/landing/MindmarketLanding.module.css'
import { publicFonts } from '../publicFonts'
import LandingScrollClass from './LandingScrollClass'
import RootState from '@/components/layout/RootState'
import styles from './Granola.module.css'

/** The landing's sections, reached from any other page. */
const links = [
  { href: '/#como-funciona', label: 'Como funciona' },
  { href: '/#seu-caminho', label: 'Níveis' },
  { href: '/#blitz', label: 'Blitz' },
  { href: '/#faq', label: 'Dúvidas' },
]

/**
 * The landing's own chrome around any page its buttons lead to: the floating pill bar, the paper and grain, the
 * goodbye footer and the same motion (rising copy, magnetic buttons). Same stylesheet as the landing, so a visit
 * from the landing finds it already loaded.
 */
export default function GranolaFrame({ children }: { children: ReactNode }) {
  return (
    <div className={`${page.page} ${publicFonts} ${landing.root} ${styles.page}`}>
      <RootState name="landing" />
      <LandingScrollClass />
      <LandingNavigation links={links} headerClassName={landing.header} navClassName={landing.nav} />
      <main id="main-content" className={styles.main}>{children}</main>
      <Footer base="/" />
      <LandingMotion />
    </div>
  )
}
