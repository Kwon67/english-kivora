'use client'

import '@/features/home/components/day-scene.css'
import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Check } from 'lucide-react'
import { gsap, useGSAP } from '@/lib/gsap'
import { finishFocusedMotion } from '@/components/motion/finishFocusedMotion'
import { dayPoints, dayStretches, farHillTop, hillShape, hillTop, trailShape, type DayPath, type DaySize } from '@/features/home/lib/dayPath'

export type DayTime = 'morning' | 'afternoon' | 'night'

const WIDE: DaySize = { width: 704, height: 236, left: 30, right: 640, foot: 166, summit: 70, sway: 30, reach: 2 }
const COMPACT: DaySize = { width: 358, height: 196, left: 24, right: 318, foot: 136, summit: 66, sway: 23, reach: 0.4 }
// The land never changes, so it is worked out once.
const LAND = [{ name: 'wide', size: WIDE }, { name: 'compact', size: COMPACT }].map(({ name, size }) => ({
  name, box: `0 0 ${size.width} ${size.height}`, far: hillShape(farHillTop, size), near: hillShape(hillTop, size), trail: trailShape(size),
}))

const at = (value: number, whole: number) => `${(value / whole) * 100}%`

/** Two leaves on a stem. One comes up beside every stop the learner has left behind. */
function Sprout() {
  return (
    <svg className="kd-sprout" viewBox="0 0 28 26" aria-hidden="true">
      <path d="M14 26C14 20 14 15 14 11" className="kd-stem" />
      <path d="M14 14C9 14 4 11 2 5C8 4 13 7 14 14Z" className="kd-leaf" />
      <path d="M14 11C14 6 18 1 25 1C25 7 20 11 14 11Z" className="kd-leaf kd-leaf--light" />
    </svg>
  )
}

function Path({ count, reached, size, name }: { count: number; reached: number; size: DaySize; name: string }) {
  const stretches = dayStretches(count, size)
  return (
    <svg className={`kd-line kd-${name}`} data-size={name} viewBox={`0 0 ${size.width} ${size.height}`} aria-hidden="true">
      {stretches.map((d, index) => <path key={index} d={d} className="kd-ahead" />)}
      {stretches.slice(0, reached).map((d, index) => <path key={index} d={d} pathLength={1} className="kd-walked" />)}
    </svg>
  )
}

/**
 * The learner's day as a hill to climb. The greeting stands in the sky, the path runs over the hill, and the ground it is
 * made of carries what to do now. No card: it goes from one side of the screen to the other.
 *
 * On opening, the hills come up, the marker walks everything done today, a sprout grows at each stop it leaves behind, and it
 * lands where the learner is. Touching a stop says what it is. The server sends the finished picture, so without the
 * script, or with reduced motion, it is all there.
 */
export default function DayScene({ path, time, label, children }: { path: DayPath; time: DayTime; label: string; children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null)
  const { stops, reached, done } = path
  const [picked, setPicked] = useState(reached)
  const wide = dayPoints(stops.length, WIDE)
  const compact = dayPoints(stops.length, COMPACT)
  // After a lesson the same page comes back with one more stop done: the bubble follows the learner.
  const route = stops.map(stop => stop.key + stop.state).join()
  const [seen, setSeen] = useState(route)
  if (seen !== route) { setSeen(route); setPicked(reached) }

  const place = (index: number) => ({
    '--x': at(wide[index].x, WIDE.width), '--y': at(wide[index].y, WIDE.height),
    '--cx': at(compact[index].x, COMPACT.width), '--cy': at(compact[index].y, COMPACT.height),
  } as CSSProperties)

  useGSAP(() => {
    const element = root.current
    if (!element) return
    const media = gsap.matchMedia()
    media.add({ motion: '(prefers-reduced-motion: no-preference)', compact: '(max-width: 47.99rem)' }, ({ conditions }) => {
      if (!conditions?.motion) return
      const q = gsap.utils.selector(element)
      const [line] = q<SVGSVGElement>(`.kd-line[data-size='${conditions.compact ? 'compact' : 'wide'}']`)
      const walked = [...line.querySelectorAll<SVGPathElement>('.kd-walked')]
      const marker = q<HTMLElement>('.kd-stop')[reached]
      const past = q<HTMLElement>('.kd-stop').slice(0, reached)
      const sprouts = q<SVGSVGElement>('.kd-sprout')
      const flag = q('.kd-flag')
      const home = { x: line.viewBox.baseVal.width, y: line.viewBox.baseVal.height }
      const points = dayPoints(stops.length, conditions.compact ? COMPACT : WIDE)
      const scale = line.getBoundingClientRect().width / home.x || 1
      const goal = points[reached]
      const moveX = gsap.quickSetter(marker, 'x', 'px') as (value: number) => void
      const moveY = gsap.quickSetter(marker, 'y', 'px') as (value: number) => void

      const story = gsap.timeline({ delay: 0.5, defaults: { ease: 'back.out(2)' } })
      gsap.set(walked, { strokeDashoffset: 1 })
      gsap.set([past, sprouts], { scale: 0 })
      gsap.set(q('.kd-says > span'), { scale: 0.6, opacity: 0 })

      if (walked.length === 0) {
        // Nothing done yet: the marker drops onto the first stop and settles.
        story.from(marker, { y: -90, duration: 0.9, ease: 'bounce.out', clearProps: 'transform' }, 0)
          .from(marker, { opacity: 0, duration: 0.15, ease: 'none', clearProps: 'opacity' }, 0)
      } else {
        moveX((points[0].x - goal.x) * scale)
        moveY((points[0].y - goal.y) * scale)
        story.from(marker, { scale: 0, duration: 0.45 }, 0)
        const pace = Math.min(0.46, 1.7 / walked.length)
        walked.forEach((stretch, index) => {
          const length = stretch.getTotalLength()
          const step = { at: 0 }
          const from = 0.3 + index * pace
          story.to(step, {
            at: 1, duration: pace, ease: walked.length === 1 ? 'power2.inOut' : index === 0 ? 'sine.in' : index === walked.length - 1 ? 'power2.out' : 'none',
            onUpdate: () => {
              const here = stretch.getPointAtLength(length * step.at)
              stretch.style.strokeDashoffset = String(1 - step.at)
              moveX((here.x - goal.x) * scale)
              moveY((here.y - goal.y) * scale)
            },
          }, from)
            .to(past[index], { scale: 1, duration: 0.5, clearProps: 'transform' }, from + 0.08)
            .to(sprouts[index], { scale: 1, duration: 0.9, ease: 'elastic.out(1, .55)' }, from + 0.2)
        })
        story.set(marker, { clearProps: 'transform' })
          .fromTo(marker, { scaleX: 1.22, scaleY: 0.8 }, { scaleX: 1, scaleY: 1, duration: 0.7, ease: 'elastic.out(1, .4)', clearProps: 'transform' })
      }
      story.addLabel('there', walked.length === 0 ? 0.55 : '-=0.55')
        .fromTo(q('.kd-ring'), { scale: 0.6, opacity: 0.9 }, { scale: 1.7, opacity: 0, duration: 1.3, ease: 'power2.out', stagger: 0.32 }, 'there')
        .to(q('.kd-says > span'), { scale: 1, opacity: 1, duration: 0.55, clearProps: 'transform,opacity' }, 'there+=0.1')
      // The flag is always on top of the hill. It only opens all the way when the day is done.
      if (done) {
        story.fromTo(flag, { scaleY: 0.4 }, { scaleY: 1, duration: 0.8, ease: 'elastic.out(1, .5)' }, 'there')
          .fromTo(q('.kd-cloth'), { scaleX: 0.15, skewY: -16 }, { scaleX: 1, skewY: 0, duration: 1.2, ease: 'elastic.out(1, .45)' }, 'there+=0.12')
      }

      // The sun and the far hill move a touch slower than the page.
      gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { start: 0, end: 520, scrub: 0.5 } })
        .to(q('.kd-sky'), { y: 46 }, 0)
        .to(q('.kd-far'), { y: 22 }, 0)
      return () => {
        gsap.set([marker, past, sprouts, walked, q('.kd-says > span')], { clearProps: 'all' })
      }
    })
    element.dataset.ready = ''
    return () => media.revert()
  }, { scope: root, dependencies: [route], revertOnUpdate: true })

  const spoken = stops[picked] ?? stops[reached]
  const bubble = picked === reached && !done ? 'Você está aqui' : spoken.name

  return (
    <div ref={root} className="kd" data-time={time} data-own-motion onFocusCapture={finishFocusedMotion}>
      <div className="kd-land">
        <div className="kd-sky" aria-hidden="true"><span className="kd-orb" /><i /><i /><i /></div>
        <div className="kd-far" aria-hidden="true">{LAND.map(({ name, box, far }) => <svg key={name} className={`kd-${name}`} viewBox={box}><path d={far} /></svg>)}</div>
        <div className="kd-near">
          <div className="kd-hill" aria-hidden="true">{LAND.map(({ name, box, near, trail }) => <svg key={name} className={`kd-${name}`} viewBox={box}><path d={near} /><path d={trail} className="kd-trail" /></svg>)}</div>
          <div className="kd-walk">
            <Path count={stops.length} reached={reached} size={WIDE} name="wide" />
            <Path count={stops.length} reached={reached} size={COMPACT} name="compact" />
            <ol className="kd-stops" aria-label={label}>
              {stops.map((stop, index) => (
                <li key={stop.key} style={place(index)}>
                  {index < reached ? <Sprout /> : null}
                  {stop.kind === 'end' ? <svg className="kd-flag" viewBox="0 0 40 52" aria-hidden="true"><path d="M5 51V3" className="kd-pole" /><path d="M5 4C14 0 21 9 35 4L30 14L35 25C21 29 14 20 5 24Z" className="kd-cloth" data-done={done || undefined} /></svg> : null}
                  <button type="button" className="kd-stop" data-state={stop.state} data-kind={stop.kind} aria-pressed={picked === index} aria-current={index === reached ? 'step' : undefined}
                    aria-label={`${stop.name}${stop.state === 'done' ? ', feito' : index === reached && !done ? ', você está aqui' : ''}`} onClick={() => setPicked(index)}>
                    {index === reached ? <><span className="kd-ring" aria-hidden="true" /><span className="kd-ring" aria-hidden="true" /></> : null}
                    {stop.state === 'done' || (stop.kind === 'end' && done) ? <Check size={14} strokeWidth={2.8} aria-hidden="true" /> : <i aria-hidden="true" />}
                  </button>
                </li>
              ))}
            </ol>
            <p className="kd-says" style={place(picked in stops ? picked : reached)} data-edge={picked === 0 ? 'left' : picked >= stops.length - 2 && stops.length > 2 ? 'right' : undefined} data-end={spoken.kind === 'end' || undefined} aria-live="polite"><span key={`${picked}${route}`}>{bubble}</span></p>
          </div>
        </div>
      </div>
      <div className="kd-ground">{children}</div>
    </div>
  )
}
