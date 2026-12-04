import { memo, useId, type ReactNode } from 'react'
import styles from './KivoraLanding.module.css'

export type SceneName = 'dawn' | 'field' | 'lake' | 'dusk'

type Palette = { sky: [string, string]; sun: string; far: string; mid: string; near: string; extra?: string }

const palettes: Record<SceneName, Palette> = {
  dawn: { sky: ['#f9e3c4', '#f1b98e'], sun: '#fff4d6', far: '#e3a77c', mid: '#c4825a', near: '#8d5a3c' },
  field: { sky: ['#eef3d6', '#cfe28f'], sun: '#fffbe8', far: '#b3c978', mid: '#7f9a46', near: '#40552f' },
  lake: { sky: ['#dbe9e8', '#a9cbcc'], sun: '#f7fbf4', far: '#86a9a5', mid: '#5c837f', near: '#2f4a40', extra: '#6f9fa3' },
  dusk: { sky: ['#2b3124', '#5b6b3c'], sun: '#e8f59b', far: '#4c5a33', mid: '#36412a', near: '#1f241b' },
}

const stars = [[90, 70], [170, 140], [260, 60], [340, 120], [420, 40], [680, 90], [730, 170], [120, 210], [470, 150], [600, 40], [210, 100], [760, 60]]

/** One painted layer. Each sits in its own box, so moving it shifts a ready-made picture instead of repainting the scene. */
function Layer({ depth, twinkle, children }: { depth?: string; twinkle?: string; children: ReactNode }) {
  return <svg data-depth={depth} data-twinkle={twinkle} className={styles.sceneLayer} viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice">{children}</svg>
}

/**
 * Painted landscape used behind product windows. Layers carry data-depth so a
 * parent timeline can move them at different speeds; the scene is decorative.
 */
function Scenery({ name, className = '' }: { name: SceneName; className?: string }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const p = palettes[name]
  const sky = `${id}sky`
  const glow = `${id}glow`
  const haze = `${id}haze`

  return (
    <div className={`${styles.scenery} ${className}`.trim()} data-scene={name} aria-hidden="true">
      <Layer>
        <defs>
          <linearGradient id={sky} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={p.sky[0]} />
            <stop offset="1" stopColor={p.sky[1]} />
          </linearGradient>
        </defs>
        <rect width="800" height="600" fill={`url(#${sky})`} />
      </Layer>
      <Layer depth="sun">
        <defs>
          <radialGradient id={glow}>
            <stop offset="0" stopColor={p.sun} stopOpacity=".95" />
            <stop offset=".35" stopColor={p.sun} stopOpacity=".55" />
            <stop offset="1" stopColor={p.sun} stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="560" cy="210" r="210" fill={`url(#${glow})`} />
        <circle cx="560" cy="210" r="54" fill={p.sun} />
      </Layer>
      {/* Stars sit in two layers of their own, so each set can twinkle as a whole picture (opacity only, no repaint). */}
      {name === 'dusk' && ['a', 'b'].map((group, set) => (
        <Layer key={group} depth="far" twinkle={group}>
          <g fill="#f4f7e4" opacity=".75">
            {stars.filter((_, index) => index % 2 === set).map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r={x % 3 ? 1.6 : 2.4} />)}
          </g>
        </Layer>
      ))}
      <Layer depth="far">
        <defs>
          <linearGradient id={haze} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={p.sky[1]} stopOpacity="0" />
            <stop offset="1" stopColor={p.sky[1]} stopOpacity=".55" />
          </linearGradient>
        </defs>
        <path fill={p.far} d="M-20 360 C 80 300 160 280 250 318 S 420 250 520 290 S 700 240 830 300 L 830 640 L -20 640 Z" />
        <rect y="300" width="800" height="340" fill={`url(#${haze})`} />
      </Layer>
      <Layer depth="mid">
        <path fill={p.mid} d="M-20 430 C 70 380 150 372 240 400 S 400 352 500 392 S 690 360 830 402 L 830 640 L -20 640 Z" />
        {p.extra && <>
          <path fill={p.extra} d="M-20 470 L 830 470 L 830 640 L -20 640 Z" />
          <path stroke={p.sun} strokeOpacity=".5" strokeWidth="3" strokeLinecap="round" d="M470 500h120M500 520h70M440 540h40M520 556h90" />
        </>}
      </Layer>
      <Layer depth="near">
        <path fill={p.near} d={p.extra
          ? 'M-20 540 C 60 520 120 470 170 500 L 200 430 L 230 500 C 300 520 380 560 440 572 L 830 600 L 830 640 L -20 640 Z'
          : 'M-20 520 C 90 470 190 470 290 500 S 470 540 580 500 S 740 470 830 496 L 830 640 L -20 640 Z'} />
        {name === 'field' && (
          <g stroke={p.near} strokeWidth="5" strokeLinecap="round">
            <path d="M110 486v-46M110 456l-14-12M110 448l12-14" />
            <path d="M690 478v-58M690 444l-16-14M690 434l14-16" />
          </g>
        )}
      </Layer>
    </div>
  )
}

export default memo(Scenery)
