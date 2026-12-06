'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { BookOpen, CalendarDays, Camera, Check, Clock3, Cloud, Flame, Image as Picture, Mail, Map, Music2, Settings, Sun } from 'lucide-react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import { cssEnter, easeOutExpo } from './cssEnter'
import styles from './AppPhone.module.css'
import { brandAsset } from '@/lib/brandAssets'

/** Each beat of the little film, how long it holds and, when the finger taps, where on the 174 × 366 screen. */
const steps = [
  { name: 'home', ms: 1300 },
  { name: 'sheet', ms: 2000, tap: [146, 62] },
  { name: 'added', ms: 1300 },
  { name: 'open', ms: 1500, tap: [145, 147], at: 300 },
  { name: 'splash', ms: 900 },
  { name: 'app', ms: 1900, tap: [87, 173] },
  { name: 'card', ms: 1500, tap: [87, 122] },
  { name: 'flip', ms: 1900, tap: [50, 240] },
  { name: 'next', ms: 1600, tap: [87, 122] },
  { name: 'flip2', ms: 1800, tap: [124, 240] },
  { name: 'done', ms: 2600 },
] as const satisfies ReadonlyArray<{ name: string, ms: number, tap?: readonly [number, number], at?: number }>

const apps = [
  { Icon: Sun, tone: 'sand' }, { Icon: Camera, tone: 'ink' }, { Icon: Music2, tone: 'coral' }, { Icon: Map, tone: 'sky' },
  { Icon: CalendarDays, tone: 'paper' }, { Icon: Mail, tone: 'sky' }, { Icon: Cloud, tone: 'sage' }, { Icon: Picture, tone: 'lime' },
  { Icon: Clock3, tone: 'ink' }, { Icon: BookOpen, tone: 'sand' }, { Icon: Settings, tone: 'sage' },
]
const sparks = Array.from({ length: 10 }, (_, index) => index)
const still = steps.findIndex(step => step.name === 'app')

function Mark({ size }: { size: number }) {
  // eslint-disable-next-line @next/next/no-img-element -- a tiny static mark inside a decorative mock
  return <img src={brandAsset('/brand/kivora-mark.svg')} alt="" width={size} height={Math.round(size * 396 / 317)} draggable={false} />
}

/**
 * The "Vira app no celular" phone, as a small film made of real markup: the Kivora icon is added to a home screen,
 * the app opens from it, a review starts, two flashcards flip and get graded, and the round ends. It plays while the
 * phone is on screen and holds still otherwise, or for readers who prefer less motion. Everything moves by
 * transform or opacity, so the browser can run it on its own.
 */
export default function AppPhone() {
  const root = useRef<HTMLDivElement>(null)
  const phone = useRef<HTMLDivElement>(null)
  const lite = useLandingLite()
  const [step, setStep] = useState(0)
  const [inView, setInView] = useState(false)
  const [calm, setCalm] = useState(false)

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setCalm(media.matches)
    update()
    media.addEventListener('change', update)
    const element = root.current
    if (!element) return () => media.removeEventListener('change', update)
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: .35 })
    observer.observe(element)
    return () => { observer.disconnect(); media.removeEventListener('change', update) }
  }, [])

  const playing = inView && !lite && !calm
  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => setStep(current => (current + 1) % steps.length), steps[step].ms)
    return () => window.clearTimeout(timer)
  }, [step, playing])

  // The phone rises into the card and settles, once, when the card arrives.
  useGSAP(() => {
    if (lite) return
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference)', () => cssEnter([phone.current!], {
      from: 'translate3d(0, 120px, 0) rotate(-5deg)', opacity: 0, duration: 1.2, ease: easeOutExpo, trigger: root.current!, start: 'top 85%',
    }))
    return () => media.revert()
  }, { scope: root, dependencies: [lite], revertOnUpdate: true })

  const shown = playing ? step : (lite || calm ? still : step)
  const current = steps[shown]
  const tap = 'tap' in current ? current.tap : null
  const style = {
    '--fx': `${tap?.[0] ?? 87}px`, '--fy': `${tap?.[1] ?? 200}px`,
    '--tap': `${'at' in current ? current.at : current.ms - 520}ms`,
  } as CSSProperties

  return (
    <div ref={root} className={styles.box} aria-hidden="true">
      <div ref={phone} className={styles.phone} data-phone>
        <div className={styles.screen} data-step={current.name} data-playing={playing || undefined} style={style}>
          <div className={styles.status}><span>9:41</span><i className={styles.island} /><span className={styles.bars}><i /><i /><i /><i /></span></div>

          <div className={styles.springboard}>
            <div className={styles.grid}>
              {apps.map(({ Icon, tone }, index) => <span key={index} className={styles.icon} data-tone={tone}><Icon size={13} strokeWidth={2} /></span>)}
              <span className={styles.slot}><span className={styles.kIcon}><Mark size={14} /></span></span>
            </div>
            <div className={styles.sheet}>
              <div className={styles.sheetHead}><span>Cancelar</span><strong>Tela de Início</strong><b className={styles.add}>Adicionar</b></div>
              <div className={styles.sheetRow}><span className={styles.kIconStatic}><Mark size={16} /></span><span>Kivora</span></div>
              <p>Um ícone será adicionado à sua Tela de Início.</p>
            </div>
          </div>

          <div className={styles.app}>
            <div className={styles.splash}><Mark size={34} /></div>

            <div className={`${styles.view} ${styles.home}`}>
              <div className={styles.homeHead}><strong>Bom dia!</strong><span className={styles.streak}><Flame size={10} strokeWidth={2.2} /> 7 dias</span></div>
              <div className={styles.today}>
                <span className={styles.todayLabel}>Revisão de hoje</span>
                <strong>12 cartões</strong>
                <span className={styles.meter}><i /></span>
                <span className={styles.start}>Começar</span>
              </div>
              <div className={styles.tiles}><span>Tutor de IA</span><span>Blitz</span></div>
            </div>

            <div className={`${styles.view} ${styles.cards}`}>
              <span className={styles.progress}><i /></span>
              <div className={styles.deck}>
                <div className={styles.card} data-card="1"><span className={styles.face} lang="en">on the way</span><span className={`${styles.face} ${styles.back}`}>a caminho</span></div>
                <div className={styles.card} data-card="2"><span className={styles.face} lang="en">around the corner</span><span className={`${styles.face} ${styles.back}`}>logo ali na esquina</span></div>
              </div>
              <div className={styles.grades}><span>De novo</span><span>Difícil</span><span>Lembrei</span><span>Fácil</span></div>
            </div>

            <div className={`${styles.view} ${styles.done}`}>
              <span className={styles.doneCheck}><Check size={22} strokeWidth={2.6} />{sparks.map(index => <i key={index} style={{ '--a': `${index * 36}deg` } as CSSProperties} />)}</span>
              <strong>Tudo revisado!</strong>
              <span>Volte amanhã para a próxima rodada.</span>
            </div>
          </div>

          <i className={styles.finger} data-on={tap && playing ? (shown % 2 ? 'a' : 'b') : undefined} />
        </div>
      </div>
    </div>
  )
}
