'use client'

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import Link from 'next/link'
import { ArrowUpRight, Coffee, Compass, Feather, Mic, Mountain, Sprout, type LucideIcon } from 'lucide-react'
import { gsap, useGSAP } from '@/lib/gsap'
import { useLandingLite } from '../useLandingLite'
import { easeOutExpo, startLine } from './cssEnter'
import styles from './LevelPath.module.css'
import { landingTrack } from './landingTrack'

type Level = { level: string, band: string, label: string, phrase: string, goal: string, Icon: LucideIcon }

const levels: Level[] = [
  { level: 'A1', band: 'Base', label: 'Primeiros encontros', phrase: 'Hello, I’m learning English.', goal: 'Apresente-se, reconheça palavras e construa suas primeiras frases.', Icon: Sprout },
  { level: 'A2', band: 'Base', label: 'O seu dia a dia', phrase: 'Could I have a coffee, please?', goal: 'Fale sobre sua rotina, faça pedidos e encontre seu caminho.', Icon: Coffee },
  { level: 'B1', band: 'Autonomia', label: 'Mais independência', phrase: 'Let me tell you what happened.', goal: 'Conte experiências, converse sobre planos e explique suas ideias.', Icon: Compass },
  { level: 'B2', band: 'Autonomia', label: 'Sua voz no mundo', phrase: 'Here’s how I see it.', goal: 'Defenda pontos de vista e participe de conversas mais complexas.', Icon: Mic },
  { level: 'C1', band: 'Proficiência', label: 'Clareza e nuances', phrase: 'That’s a compelling perspective.', goal: 'Explore nuances, argumentos e diferentes registros de linguagem.', Icon: Feather },
  { level: 'C2', band: 'Proficiência', label: 'Expressão com precisão', phrase: 'There’s more to it than meets the eye.', goal: 'Refine a precisão, interprete sutilezas e amplie seu repertório.', Icon: Mountain },
]
const bands = ['Base', 'Autonomia', 'Proficiência']
const last = levels.length - 1
const quiet = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

function Slide({ item, index, entering }: { item: Level, index: number, entering: boolean }) {
  const { Icon } = item
  return (
    <div className={styles.slide} data-slide data-level={item.level} data-entering={entering || undefined}>
      <span className={styles.ghost} data-ghost aria-hidden="true">{item.level}</span>
      <div className={styles.slideHead}>
        <span className={styles.stamp} aria-hidden="true"><Icon size={22} strokeWidth={1.7} /></span>
        <p className={styles.label}><strong>{item.label}</strong><span>Etapa {index + 1} de 6 · {item.band}</span></p>
      </div>
      <h3 lang="en" className={styles.phrase}>
        {`“${item.phrase}”`.split(' ').map((word, position) => (
          <span key={position} style={{ '--i': position } as CSSProperties}>{word}</span>
        )).flatMap((word, position) => position ? [' ', word] : [word])}
      </h3>
      <p className={styles.goal}>{item.goal}</p>
    </div>
  )
}

/**
 * The level picker as a trail: six stops on a line that fills up to the chosen level, a thumb that springs between
 * stops, and the example that slides in from the side the reader is heading. While it is on screen and untouched it
 * walks the trail by itself; a tap, a swipe or a key hands it over and it waits a while before walking again.
 * Every move is transform or opacity: CSS transitions for the trail, the browser's own animations for the switch.
 */
export default function LevelPath() {
  const root = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const lite = useLandingLite()
  const [index, setIndex] = useState(0)
  const [leaving, setLeaving] = useState<{ index: number, run: number } | null>(null)
  const [run, setRun] = useState(0)
  const [auto, setAuto] = useState(true)
  const [inView, setInView] = useState(false)
  const direction = useRef(1)
  const resume = useRef<number>(undefined)
  const swipe = useRef<{ x: number, y: number } | null>(null)

  function go(next: number, byHand: boolean) {
    const target = (next + levels.length) % levels.length
    if (byHand) {
      setAuto(false)
      window.clearTimeout(resume.current)
      resume.current = window.setTimeout(() => setAuto(true), 12000)
    }
    if (target === index) return
    if (byHand) landingTrack('level_chosen', { level: levels[target].level })
    direction.current = target > index ? 1 : -1
    setLeaving({ index, run })
    setIndex(target)
    setRun(current => current + 1)
  }

  // The switch: the old example leaves toward where we came from, the new one arrives from where we are going.
  // The big level mark behind each moves further than the text, so the card reads as having depth.
  useLayoutEffect(() => {
    const box = stage.current
    if (!box || run === 0) return
    const outgoing = box.querySelector<HTMLElement>(':scope > [data-out]')
    const incoming = box.querySelector<HTMLElement>(':scope > [data-in]')
    if (quiet() || typeof Element.prototype.animate !== 'function') { setLeaving(null); return }
    const shift = direction.current * 56
    const timing = { duration: 620, easing: easeOutExpo }
    const animations: Animation[] = []
    if (incoming) {
      animations.push(incoming.animate([{ transform: `translate3d(${shift}px, 0, 0)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { ...timing, fill: 'backwards' }))
      const ghost = incoming.querySelector('[data-ghost]')
      if (ghost) animations.push(ghost.animate([{ transform: `translate3d(${shift * 2.2}px, 0, 0)` }, { transform: 'none' }], { duration: 900, easing: easeOutExpo }))
    }
    if (outgoing) {
      const out = outgoing.animate([{ transform: 'none', opacity: 1 }, { transform: `translate3d(${-shift * .6}px, 0, 0)`, opacity: 0 }], { duration: 300, easing: 'cubic-bezier(.4, 0, 1, 1)', fill: 'forwards' })
      animations.push(out)
      out.finished.then(() => setLeaving(current => current?.run === run - 1 ? null : current), () => {})
    }
    return () => animations.forEach(animation => animation.cancel())
  }, [run])

  // Walks the trail only while it can be seen.
  useEffect(() => {
    const element = root.current
    if (!element) return
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: .45 })
    observer.observe(element)
    return () => { observer.disconnect(); window.clearTimeout(resume.current) }
  }, [])

  // The trail draws itself across the six stops and each stop lights up the moment the line reaches it. On mouse
  // screens the scroll draws it (scrubbed, so scrolling back rewinds it); on touch screens it plays once on a clock,
  // because a JS scrub runs at 60 Hz on iPhone Safari against a 120 Hz scroll. Already on screen at setup: left drawn.
  useGSAP(() => {
    if (lite) return
    const element = root.current!
    const line = element.querySelector<SVGLineElement>('[data-rail-line]')
    const stops = Array.from(element.querySelectorAll<HTMLElement>('[data-stop]'))
    if (!line || element.getBoundingClientRect().top <= startLine('top 85%')) return

    // A stop lights when the drawn share of the line passes its place on it (first stop at 0, last at 1).
    const light = (progress: number) => stops.forEach((stop, position) => {
      const reached = progress >= position / last - .001
      if (reached && stop.dataset.lit === undefined) stop.dataset.lit = ''
      else if (!reached && stop.dataset.lit !== undefined) delete stop.dataset.lit
    })
    const media = gsap.matchMedia()
    media.add('(prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine)', () => {
      gsap.fromTo(line, { drawSVG: '0%' }, {
        drawSVG: '100%', ease: 'none',
        onUpdate() { light(this.progress()) },
        scrollTrigger: { trigger: element, start: 'top 85%', end: 'top 35%', scrub: .6 },
      })
    })
    media.add('(prefers-reduced-motion: no-preference) and (hover: none)', () => {
      gsap.set(line, { drawSVG: '0%' })
      gsap.to(line, {
        drawSVG: '100%', duration: 1.4, ease: 'power2.inOut', delay: .2,
        onUpdate() { light(this.progress()) },
        scrollTrigger: { trigger: element, start: 'top 85%', once: true },
      })
    })
    return () => {
      media.revert()
      for (const stop of stops) delete stop.dataset.lit
    }
  }, { scope: root, dependencies: [lite], revertOnUpdate: true })

  function down(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== 'mouse') swipe.current = { x: event.clientX, y: event.clientY }
  }
  function up(event: PointerEvent<HTMLDivElement>) {
    const start = swipe.current
    swipe.current = null
    if (!start) return
    const [dx, dy] = [event.clientX - start.x, event.clientY - start.y]
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.4) go(index + (dx < 0 ? 1 : -1), true)
  }

  const walking = auto && inView && !lite
  const current = levels[index]
  const outgoing = leaving ? levels[leaving.index] : null

  return (
    <div ref={root} className={styles.path} style={{ '--i': index, '--p': index / last } as CSSProperties}>
      <div className={styles.track} role="group" aria-label="Explore os níveis de inglês"
        onKeyDown={event => {
          const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: last }[event.key]
          if (next === undefined || next < 0 || next > last) return
          event.preventDefault()
          go(next, true)
          root.current?.querySelectorAll<HTMLButtonElement>('[data-stop]')[next]?.focus()
        }}>
        <span className={styles.rail} aria-hidden="true">
          {/* Drawn line (DrawSVG). The viewBox is 2 units tall like the rail, so only its length stretches with the width. */}
          <svg className={styles.railLine} viewBox="0 0 100 2" preserveAspectRatio="none" focusable="false">
            <line data-rail-line x1="0" y1="1" x2="100" y2="1" />
          </svg>
          <i data-trail />
        </span>
        <span className={styles.thumbLane} aria-hidden="true"><i key={index} className={styles.thumb} /></span>
        {levels.map((item, position) => (
          <button key={item.level} type="button" data-stop className={styles.stop} aria-pressed={index === position}
            data-passed={position < index || undefined} aria-controls="level-example" aria-label={`${item.level}, ${item.band}`}
            onClick={() => go(position, true)}>
            <span className={styles.dot} aria-hidden="true" />
            <span className={styles.code}>{item.level}</span>
          </button>
        ))}
      </div>
      <div className={styles.bands} aria-hidden="true">
        {bands.map(band => <span key={band} data-on={current.band === band || undefined}>{band}</span>)}
      </div>

      <div ref={stage} id="level-example" className={styles.stage} aria-live="polite" aria-atomic="true"
        onPointerDown={down} onPointerUp={up} onPointerCancel={() => { swipe.current = null }}>
        {outgoing && leaving && (
          <div key={`out-${leaving.run}`} data-out className={styles.layer} aria-hidden="true">
            <Slide item={outgoing} index={leaving.index} entering={false} />
          </div>
        )}
        <div key={`in-${run}`} data-in className={styles.layer}>
          <Slide item={current} index={index} entering={run > 0} />
        </div>
        <span className={styles.timer} data-walking={walking || undefined} aria-hidden="true">
          <i key={`${index}-${walking}`} onAnimationEnd={event => { event.stopPropagation(); go(index + 1, false) }} />
        </span>
      </div>

      <div className={styles.foot}>
        <Link href="/register" transitionTypes={['kivora-auth']} className={styles.start} data-level={current.level}>
          Começar grátis no <span key={current.level} className={styles.startLevel}>{current.level}</span>
          <ArrowUpRight size={17} strokeWidth={1.9} aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}
