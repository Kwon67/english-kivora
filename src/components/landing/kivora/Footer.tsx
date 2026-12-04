'use client'

import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import Link from 'next/link'
import { ArrowUp, ArrowUpRight } from 'lucide-react'
import BrandMark from '@/components/ui/BrandMark'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import { cssEnter, easeOutCubic, easeOutExpo } from './cssEnter'
import styles from './KivoraLanding.module.css'

const goodbyes = [
  { en: 'See you tomorrow.', pt: 'Até amanhã.' },
  { en: 'Catch you later!', pt: 'Até mais tarde!' },
  { en: 'Keep practicing!', pt: 'Continue praticando!' },
  { en: 'Take care!', pt: 'Se cuida!' },
  { en: 'Talk soon.', pt: 'Até breve.' },
]

// Words sit in their own boxes so each can move; the spaces stay between the boxes, where the line keeps them.
const words = (line: string) => line.split(' ').flatMap((word, index) => [
  ...(index ? [' '] : []),
  <span key={index} style={{ '--i': index } as CSSProperties}>{word}</span>,
])

/**
 * The page signs off in English: a goodbye that changes on a clock and shows its translation on a tap, links that
 * underline as you reach them, and the name that answers the pointer. Every move is transform or opacity, played
 * by CSS; the clock only swaps the line, and it stops while the footer is off screen.
 */
/** `base` is '/' away from the landing, so the product links lead back to its sections. */
export default function Footer({ base = '' }: { base?: '' | '/' }) {
  const root = useRef<HTMLElement>(null)
  const lite = useLandingLite()
  const [index, setIndex] = useState(0)
  const [translated, setTranslated] = useState(false)
  const inView = useRef(false)
  const quietUntil = useRef(0)
  const year = new Date().getUTCFullYear()

  // A new goodbye every few seconds while the footer is on screen; a tap holds the current one a while.
  useEffect(() => {
    const footer = root.current
    if (!footer || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const observer = new IntersectionObserver(([entry]) => { inView.current = entry.isIntersecting }, { threshold: .2 })
    observer.observe(footer)
    const timer = window.setInterval(() => {
      if (!inView.current || document.hidden || Date.now() < quietUntil.current) return
      setTranslated(false)
      setIndex(current => (current + 1) % goodbyes.length)
    }, 3600)
    return () => { observer.disconnect(); window.clearInterval(timer) }
  }, [])

  // The footer opens once on arrival: the goodbye rises, the columns follow, the rule draws across.
  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => {
      const footer = root.current!
      const pick = (query: string) => Array.from(footer.querySelectorAll<HTMLElement>(query))
      const cleanups = [
        cssEnter(pick('[data-footer-rise]'), {
          from: 'translate3d(0, 46px, 0)', opacity: 0, duration: 1.1, ease: easeOutExpo, stagger: .08,
          trigger: footer, start: 'top 85%',
        }),
        cssEnter(pick('[data-footer-col]'), {
          from: 'translate3d(0, 28px, 0)', opacity: 0, duration: .9, ease: easeOutCubic, stagger: .07, delay: .25,
          trigger: footer, start: 'top 85%',
        }),
        cssEnter(pick('[data-footer-rule]'), {
          from: 'scaleX(0)', origin: '0 50%', duration: 1.4, ease: easeOutExpo, delay: .4,
          trigger: footer, start: 'top 85%',
        }),
      ]
      return () => cleanups.forEach(cleanup => cleanup())
    })
    return () => media.revert()
  }, { scope: root, dependencies: [lite], revertOnUpdate: true })

  function flip() {
    quietUntil.current = Date.now() + 7000
    setTranslated(current => !current)
  }

  // Restart the wave even mid-flight: drop the attribute, let the browser see it gone, then set it again.
  function wave(event: MouseEvent<HTMLElement>) {
    const giant = event.currentTarget
    delete giant.dataset.wave
    void giant.offsetWidth
    giant.dataset.wave = ''
  }

  function toTop() {
    const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: smooth ? 'smooth' : 'auto' })
  }

  const line = goodbyes[index]

  return (
    <footer ref={root} className={styles.footer}>
      <span className={styles.footerGlow} aria-hidden="true" />

      <div className={styles.footerHello}>
        <p className={styles.kicker} data-footer-rise>Até a próxima</p>
        <button type="button" className={styles.footerPhrase} data-footer-rise data-lang={translated ? 'pt' : 'en'} onClick={flip}
          aria-label={translated ? `${line.pt} Toque para ver em inglês.` : `${line.en} Toque para ver a tradução.`}>
          <span key={`en-${index}`} lang="en" className={styles.footerPhraseEn} aria-hidden="true">{words(line.en)}</span>
          <span key={`pt-${index}`} className={styles.footerPhrasePt} aria-hidden="true">{words(line.pt)}</span>
        </button>
        <p className={styles.footerHint} data-footer-rise aria-hidden="true">
          <span className={styles.footerHintDot} />{translated ? 'Toque de novo pra voltar ao inglês' : 'Toque na frase pra ver a tradução'}
        </p>
        <div data-footer-rise>
          <Link href="/register" transitionTypes={['kivora-auth']} className={styles.cta} data-tone="light" data-magnetic>
            Começar grátis<ArrowUpRight size={18} strokeWidth={1.9} aria-hidden="true" />
          </Link>
        </div>
      </div>

      <i className={styles.footerRule} data-footer-rule aria-hidden="true" />

      <div className={styles.footerTop}>
        <div className={styles.footerBrand} data-footer-col>
          <BrandMark compact tone="light" />
          <p>Inglês do A1 ao C2, praticado todo dia.</p>
        </div>
        <nav aria-label="Rodapé" className={styles.footerCols}>
          <div data-footer-col><p>Produto</p><a href={`${base}#como-funciona`}>Como funciona</a><a href={`${base}#seu-caminho`}>Níveis</a><a href={`${base}#blitz`}>Blitz</a><a href={`${base}#precos`}>Plano gratuito</a></div>
          <div data-footer-col><p>Conta</p><Link href="/login" transitionTypes={['kivora-auth']}>Entrar</Link><Link href="/register" transitionTypes={['kivora-auth']}>Criar conta</Link></div>
          <div data-footer-col><p>Kivora</p><Link href="/contato">Contato</Link><Link href="/privacy">Privacidade</Link><Link href="/terms">Termos de uso</Link></div>
        </nav>
      </div>

      <div className={styles.footerBottom}>
        <span>© {year} Kivora English</span>
        <span>Feito no Brasil</span>
        <button type="button" className={styles.footerTopButton} onClick={toTop}>
          Voltar ao topo <span className={styles.footerTopIcon}><ArrowUp size={15} strokeWidth={2} aria-hidden="true" /></span>
        </button>
      </div>

      {/* The name lifts letter by letter under a mouse; a tap sends a wave through it. */}
      <p className={styles.footerGiant} data-footer-giant aria-hidden="true" onClick={wave}
        onAnimationEnd={event => { if (event.target === event.currentTarget.lastElementChild) delete event.currentTarget.dataset.wave }}>
        {Array.from('Kivora', (letter, position) => <span key={position} style={{ '--i': position } as CSSProperties}>{letter}</span>)}
      </p>
    </footer>
  )
}
