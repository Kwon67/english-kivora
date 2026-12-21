import { dome, PANDA_HEAD } from '@/features/profile/characters/characterArt'
import { culmPoint, PANDA_REST } from '@/features/explore/lib/bambooGeometry'

const INK = '#1d2019'
const PAPER = '#fbfaf5'
const PAD = '#8f8a80'

/** The paw that never lets go. Everything else swings around it. */
export const GRIP = { x: 5, y: -30 } as const
export const SHOULDER = { x: -34, y: 2 } as const
export const HIP = { x: -36, y: 48 } as const
export const NECK = { x: -40, y: -22 } as const

/**
 * Bambu, the panda, hugging the culm from its left. Same head as the portrait in the profile, plus a body.
 * The origin is the middle of the culm where it holds on. BambooPlay moves the `data-k` parts; without it, it sits.
 */
export default function BambooPanda() {
  const rest = culmPoint(PANDA_REST, 0)
  return (
    <g data-k="panda" transform={`translate(${rest.x} ${rest.y})`}>
      <g transform="scale(1.16)"><g data-k="swing">
        <circle cx="-67" cy="56" r="8" fill={PAPER} />
        <path d={dome({ x: -40, t: -36, m: 26, b: 72, w: 31, top: 21, above: 33, below: 26, bottom: 18 })} fill={INK} />
        <path d={dome({ x: -41, t: 8, m: 36, b: 65, w: 23.5, top: 13, above: 15, below: 16, bottom: 13 })} fill={PAPER} />
        <g data-k="leg-far">
          <path d="M-32 44C-20 34 -8 34 3 40" fill="none" stroke={INK} strokeWidth="17" strokeLinecap="round" />
          <ellipse cx="7" cy="40.4" rx="7.4" ry="10.4" fill={INK} />
          <ellipse cx="8.4" cy="42.6" rx="3.5" ry="4.2" fill={PAD} />
          <circle cx="4.4" cy="35.6" r="1.6" fill={PAD} /><circle cx="8.4" cy="34.4" r="1.6" fill={PAD} /><circle cx="12" cy="36" r="1.6" fill={PAD} />
        </g>
        <g data-k="leg-near">
          <path d="M-38 60C-24 54 -10 58 1 66" fill="none" stroke={INK} strokeWidth="18" strokeLinecap="round" />
          <ellipse cx="5" cy="67.4" rx="7.8" ry="11" fill={INK} />
          <ellipse cx="6.4" cy="69.8" rx="3.7" ry="4.5" fill={PAD} />
          <circle cx="2.2" cy="62.4" r="1.7" fill={PAD} /><circle cx="6.4" cy="61.2" r="1.7" fill={PAD} /><circle cx="10.2" cy="62.8" r="1.7" fill={PAD} />
        </g>
        <g data-k="head"><g transform="translate(-100.5 -119) scale(1.14)">
          {PANDA_HEAD}
          <g data-k="gasp" opacity="0">
            <ellipse cx="50" cy="73" rx="4.6" ry="5.4" fill={INK} /><path d="M46.6 75.6C47.6 73.8 48.8 73.2 50 73.2S52.4 73.8 53.4 75.6C52.6 77.4 51.4 78.4 50 78.4S47.4 77.4 46.6 75.6z" fill="#d9704c" />
          </g>
        </g></g>
        {/* In front of the face: the paw that holds has to be seen holding. */}
        <g data-k="arm-top"><path d={`M-26 -12C-16 -26 -8 -30 ${GRIP.x} ${GRIP.y}`} fill="none" stroke={INK} strokeWidth="15" strokeLinecap="round" /></g>
        <g data-k="arm-low"><path d="M-34 4C-22 -4 -10 -4 6 2" fill="none" stroke={INK} strokeWidth="16" strokeLinecap="round" /></g>
        <g data-k="sweat" opacity="0" fill="#7db9c4">
          <path d="M-98 -76C-103 -79 -105 -83 -104 -88C-99 -87 -96 -82 -98 -76z" /><path d="M-92 -96C-95 -101 -95 -105 -92 -109C-88 -105 -88 -100 -92 -96z" />
        </g>
      </g></g>
    </g>
  )
}
