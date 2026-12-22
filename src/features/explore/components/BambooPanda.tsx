import { dome, PANDA_HEAD } from '@/features/profile/characters/characterArt'
import { culmPoint, PANDA_REST } from '@/features/explore/lib/bambooGeometry'

const INK = '#1d2019'
const PAPER = '#fbfaf5'
const PAD = '#8f8a80'
const KNUCKLE = '#4a4f42'

/** The paw that never lets go. Everything else swings around it. */
export const GRIP = { x: 8, y: -31 } as const
export const SHOULDER = { x: -26, y: 2 } as const
export const HIP = { x: -30, y: 48 } as const
export const NECK = { x: -40, y: -22 } as const

/** A paw seen from the back, its three fingers closed around the far edge of the culm. */
function Paw({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <ellipse cx={x} cy={y} rx="9.4" ry="8.8" fill={INK} />
      <path d={`M${x + 4.4} ${y - 3}H${x + 8.4}M${x + 4.8} ${y + 2.6}H${x + 8.6}`} fill="none" stroke={KNUCKLE} strokeWidth="1.5" strokeLinecap="round" />
    </g>
  )
}

/** A foot planted on the culm, sole towards us. */
function Foot({ x, y }: { x: number; y: number }) {
  return (
    <g>
      <ellipse cx={x} cy={y} rx="8.6" ry="10.8" fill={INK} />
      <ellipse cx={x + 0.6} cy={y + 2.6} rx="4" ry="4.4" fill={PAD} />
      {[[-4, -3.8], [0.6, -5.4], [5, -3.8]].map(([dx, dy]) => <circle key={dx} cx={x + dx} cy={y + dy} r="1.7" fill={PAD} />)}
    </g>
  )
}

/**
 * Bambu, the panda, hugging the culm from its left. Same head as the portrait in the profile, plus a body.
 * The origin is the middle of the culm where it holds on. BambooPlay moves the `data-k` parts; without it, it sits.
 */
export default function BambooPanda() {
  const rest = culmPoint(PANDA_REST, 0)
  return (
    <g data-k="panda" transform={`translate(${rest.x} ${rest.y})`}>
      <g transform="scale(1.16)"><g data-k="swing">
        <circle cx="-70" cy="58" r="8" fill={PAPER} />
        <g data-k="leg-far"><path d="M-30 42C-20 33 -8 32 6 38" fill="none" stroke={INK} strokeWidth="17" strokeLinecap="round" /><Foot x={8} y={39} /></g>
        <path d={dome({ x: -41, t: -38, m: 28, b: 74, w: 31, top: 25, above: 36, below: 25, bottom: 19 })} fill={INK} />
        <path d={dome({ x: -49, t: 6, m: 36, b: 65, w: 18.5, top: 10, above: 16, below: 16, bottom: 10 })} fill={PAPER} />
        <g data-k="leg-near"><path d="M-20 60C-12 57 -4 60 5 67" fill="none" stroke={INK} strokeWidth="18" strokeLinecap="round" /><Foot x={8} y={69} /></g>
        <g data-k="head"><g transform="translate(-100.5 -119) scale(1.14)">
          {PANDA_HEAD}
          <g data-k="gasp" opacity="0">
            <ellipse cx="50" cy="73" rx="4.6" ry="5.4" fill={INK} /><path d="M46.6 75.6C47.6 73.8 48.8 73.2 50 73.2S52.4 73.8 53.4 75.6C52.6 77.4 51.4 78.4 50 78.4S47.4 77.4 46.6 75.6z" fill="#d9704c" />
          </g>
        </g></g>
        {/* In front of the face: the paw that holds has to be seen holding. */}
        <g data-k="arm-top"><path d={`M-27 -13C-17 -26 -7 -31 ${GRIP.x} ${GRIP.y}`} fill="none" stroke={INK} strokeWidth="16" strokeLinecap="round" /><Paw x={GRIP.x} y={GRIP.y} /></g>
        <g data-k="arm-low"><path d="M-26 2C-16 -4 -6 -4 8 1" fill="none" stroke={INK} strokeWidth="16" strokeLinecap="round" /><Paw x={8} y={1.4} /></g>
        <g data-k="sweat" opacity="0" fill="#7db9c4">
          <path d="M-98 -76C-103 -79 -105 -83 -104 -88C-99 -87 -96 -82 -98 -76z" /><path d="M-92 -96C-95 -101 -95 -105 -92 -109C-88 -105 -88 -100 -92 -96z" />
        </g>
      </g></g>
    </g>
  )
}
