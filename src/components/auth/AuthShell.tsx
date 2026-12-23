import { ViewTransition, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'
import LandingWordmark from '@/components/landing/LandingWordmark'
import RiseWords from '@/components/landing/kivora/RiseWords'
import landing from '@/components/landing/kivora/KivoraLanding.module.css'
import page from '@/components/landing/MindmarketLanding.module.css'
import { publicFonts } from '@/components/public/publicFonts'
import LandingScrollClass from '@/components/public/granola/LandingScrollClass'
import RootState from '@/components/layout/RootState'
import AuthMotion from './AuthMotion'
import AuthSheet from './AuthSheet'
import AuthSwitchLink from './AuthSwitchLink'
import styles from './AuthShell.module.css'

/** Login and sign-up trade places in a shared morph; every other way in keeps its own entrance. */
const morph = { 'kivora-auth-switch': 'kivora-auth-morph', default: 'none' }
const switches = {
  '/login': { lead: 'Novo no Kivora?', href: '/register', label: 'Criar conta' },
  '/register': { lead: 'Já tem uma conta?', href: '/login', label: 'Entrar' },
} as const

/**
 * Every way into an account, in the landing's quiet register: flat paper with no gradients, a small badge, a big serif title, one muted
 * line, and the form on a single sheet. No scenery, no stickers, no menu: the page is only about getting in.
 * Every move is transform or opacity, so the compositor plays it at the screen's own rate (120 Hz on iPhone).
 */
export default function AuthShell({ title, eyebrow, description, children, current, ownSheets = false }: {
  title: string
  eyebrow: string
  description: ReactNode
  children: ReactNode
  current?: '/login' | '/register'
  /** The page lays out its own sheets (login and sign-up open a second one). */
  ownSheets?: boolean
}) {
  const other = current ? switches[current] : null
  return (
    <div className={`${page.page} ${publicFonts} ${landing.root} ${styles.page}`} data-auth-page={current}>
      <RootState name="landing" />
      <LandingScrollClass />

      <header className={styles.bar}>
        <Link href="/" aria-label="Kivora English, início" className={styles.brand}><LandingWordmark /></Link>
        <ViewTransition name="auth-switch" default="none" share={morph}>
          <div className={styles.switch}>
            {other ? <>
              <span>{other.lead}</span>
              <AuthSwitchLink href={other.href} className={styles.switchLink}>
                {other.label} <ArrowUpRight size={15} aria-hidden="true" />
              </AuthSwitchLink>
            </> : <Link href="/" className={styles.switchLink}>Voltar ao início</Link>}
          </div>
        </ViewTransition>
      </header>

      <main id="main-content" className={styles.main}>
        <section className={styles.panel} aria-labelledby="auth-title">
          <p className={styles.badge}><i aria-hidden="true" />{eyebrow}</p>
          <ViewTransition name="auth-title" default="none" share={morph}>
            <h1 id="auth-title" className={styles.title}><RiseWords text={title} /></h1>
          </ViewTransition>
          <div className={styles.description}>{description}</div>
          <ViewTransition name="auth-card" default="none" share={morph}>
            <div className={styles.tilt} data-auth-tilt>
              {ownSheets ? children : <AuthSheet title={title}>{children}</AuthSheet>}
            </div>
          </ViewTransition>
        </section>
      </main>

      <footer className={styles.foot} data-auth-foot>
        <span>© {new Date().getFullYear()} Kivora English</span>
        <nav aria-label="Rodapé">
          <Link href="/terms">Termos</Link>
          <Link href="/privacy">Privacidade</Link>
          <Link href="/contato">Contato</Link>
        </nav>
      </footer>
      <AuthMotion />
    </div>
  )
}
