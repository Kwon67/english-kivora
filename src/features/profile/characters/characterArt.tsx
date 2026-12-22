import type { ReactNode } from 'react'
import type { KivoraCharacterId } from './characters'

/*
 * Kivora's own cast, drawn on a 100 x 100 stage. Flat fills only: no gradients, shadows or outlines.
 *
 * Geometry rules, so the twelve read as one family and nothing comes loose when they move:
 * - Every symmetric shape comes from `dome`/`shoulders` or is drawn once, on the left, and reflected by `Both`.
 *   The axis is x = 50, except for the toucan, the only one seen from the side.
 * - A muzzle or a face patch never touches the outline of the head: at least 2 units stay between them.
 * - What identifies the animal stays inside r = 47 from the centre, so the round frame never cuts it.
 * - Bodies run down to y = 140, below the stage, so a hop never shows where the drawing ends.
 *
 * Parts that move carry `data-p` and, when they turn, the hinge in `data-o` ("x y"). figureActs.ts plays them. Inside
 * `Both` the right side is a reflection, so the same turn mirrors by itself. A part that moves never carries its own
 * `transform`: static transforms go on an inner element. `data-c="eyes"` is also blinked from CSS on small avatars.
 * `face` holds what slides over the head when it looks up; the outline, the ears and what touches the outline stay out.
 */
const INK = '#1d2019'
const PAPER = '#fbfaf5'
const OLIVE = '#40552f'
const LEAF = '#668241'
const LIME = '#d6ee7c'
const MUSTARD = '#f1cd5c'
const PEACH = '#f2b89a'
const CLAY = '#d9704c'
const MOUTH = '#8c3b2a'

type Dome = {
  /** Top, widest point and bottom, in y. */
  t: number; m: number; b: number
  /** Half width at `m`. */
  w: number
  /** Handles: how flat the top and the bottom are, and how straight the sides run above and below `m`. */
  top: number; above: number; below: number; bottom: number
  x?: number
}

/** A closed, smooth shape with perfect left-right symmetry: heads, muzzles, bellies. */
export function dome({ t, m, b, w, top, above, below, bottom, x = 50 }: Dome) {
  return `M${x} ${t}C${x + top} ${t} ${x + w} ${m - above} ${x + w} ${m}C${x + w} ${m + below} ${x + bottom} ${b} ${x} ${b}`
    + `C${x - bottom} ${b} ${x - w} ${m + below} ${x - w} ${m}C${x - w} ${m - above} ${x - top} ${t} ${x} ${t}Z`
}

function shoulders(w = 30, t = 77) {
  const inner = w * 0.567
  return `M${50 - w} 140V104C${50 - w} ${t + 8} ${50 - inner} ${t} 50 ${t}S${50 + w} ${t + 8} ${50 + w} 104V140Z`
}

/** Draws the left side and its exact reflection on x = 50. */
function Both({ children }: { children: ReactNode }) {
  return <>{children}<g transform="matrix(-1 0 0 1 100 0)">{children}</g></>
}

function Eyes({ gap = 11, y = 50, r = 4.6, x = 50 }: { gap?: number; y?: number; r?: number; x?: number }) {
  return (
    <g data-p="look">
      <g data-c="eyes">
        {[x - gap, x + gap].map((cx) => (
          <g key={cx} data-p="eye">
            <ellipse cx={cx} cy={y} rx={r} ry={r * 1.18} fill={INK} />
            <circle cx={cx + r * 0.34} cy={y - r * 0.42} r={r * 0.36} fill={PAPER} />
          </g>
        ))}
      </g>
    </g>
  )
}

function Cheeks({ gap = 19, y = 60, fill = PEACH, r = 4.4 }: { gap?: number; y?: number; fill?: string; r?: number }) {
  return <g data-p="cheeks">{[50 - gap, 50 + gap].map((x) => <ellipse key={x} cx={x} cy={y} rx={r} ry={r * 0.68} fill={fill} />)}</g>
}

/** The little "w" mouth. `stem` draws the line from the nose down to it. */
function Smile({ y = 62, w = 5, stem = 0, stroke = INK }: { y?: number; w?: number; stem?: number; stroke?: string }) {
  const bow = `M${50 - w} ${y}Q${50 - w / 2} ${y + w * 0.8} 50 ${y}Q${50 + w / 2} ${y + w * 0.8} ${50 + w} ${y}`
  return <path data-p="mouth" data-o={`50 ${y}`} d={stem ? `M50 ${y - stem}V${y}${bow}` : bow} fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
}

/** Hidden until a scene asks for them: the animal wondering (components/loading). Drawn on the left and mirrored. */
function Brows({ x, y, w = 4.6, stroke = INK }: { x: number; y: number; w?: number; stroke?: string }) {
  const brow = `M${x - w} ${y + 0.9}Q${x - w * 0.1} ${y - 2.3} ${x + w} ${y}`
  return (
    <g opacity="0" data-p="brows" fill="none" stroke={stroke} strokeWidth="2.4" strokeLinecap="round">
      <path data-p="brow" d={brow} />
      <g transform="matrix(-1 0 0 1 100 0)"><path data-p="brow" d={brow} /></g>
    </g>
  )
}

/** Hidden until a scene without a coloured circle asks for it: the edge of a pale face, drawn just inside its outline. */
function Edge({ d, stroke = '#c7d5ca' }: { d: string; stroke?: string }) {
  return <path opacity="0" data-p="edge" d={d} fill="none" stroke={stroke} strokeWidth="1.8" />
}

/** A rounded triangle nose, point down. */
function Nose({ y, w = 5.4, tall = 5.2, fill = INK }: { y: number; w?: number; tall?: number; fill?: string }) {
  const tip = y + tall
  return (
    <path
      d={`M50 ${y}H${50 + w - 1.4}C${50 + w + 0.4} ${y} ${50 + w} ${y + 1.5} ${50 + w - 1} ${y + 2.4}L51.5 ${tip - 0.6}C50.7 ${tip + 0.2} 49.3 ${tip + 0.2} 48.5 ${tip - 0.6}`
        + `L${50 - w + 1} ${y + 2.4}C${50 - w} ${y + 1.5} ${50 - w - 0.4} ${y} ${50 - w + 1.4} ${y}Z`}
      fill={fill}
    />
  )
}

/** Shared with the panda that climbs the bamboo (BambooPanda.tsx), so both are the same animal. */
export const PANDA_HEAD: ReactNode = (
  <g data-p="head" data-o="50 80">
    <Both><g data-p="ear" data-o="31 37"><circle cx="26" cy="29" r="10.5" fill={INK} /></g></Both>
    <path d={dome({ t: 20, m: 51, b: 82, w: 32, top: 20, above: 18, below: 18, bottom: 19 })} fill={PAPER} />
    <Edge d={dome({ t: 20.9, m: 51, b: 81.1, w: 31.1, top: 19.4, above: 17.5, below: 17.5, bottom: 18.5 })} />
    <g data-p="face">
      <Both><ellipse cx="36.5" cy="50" rx="9" ry="10.5" transform="rotate(24 36.5 50)" fill={INK} /></Both>
      {/* Black on black, so what shows of the eye is its light: one large glint and one small. */}
      <g data-p="look">
        <g data-c="eyes">
          {[38, 62].map((x) => <g key={x} data-p="eye"><circle cx={x + 0.8} cy="48" r="3.3" fill={PAPER} /><circle cx={x - 1.9} cy="52.9" r="1.4" fill={PAPER} /></g>)}
        </g>
      </g>
      <Nose y={60.5} />
      <Smile y={69.4} w={5} stem={3.6} />
      <Brows x={38} y={35.6} />
    </g>
  </g>
)

export const CHARACTER_ART: Record<KivoraCharacterId, { background: string; art: ReactNode }> = {
  panda: {
    background: LIME,
    art: (
      <>
        <path data-p="body" data-o="50 104" d={shoulders(30, 77)} fill={INK} />
        {PANDA_HEAD}
        <g data-p="prop" data-o="72 92">
          <path d="M65.6 109L78.5 68" fill="none" stroke={OLIVE} strokeWidth="4.6" strokeLinecap="round" />
          <path d="M70.2 86.9l5.6 1.8M74.1 74.6l5.6 1.8" fill="none" stroke={LEAF} strokeWidth="2" strokeLinecap="round" />
          <path d="M78.5 69.5C76.5 62 79.5 56 87 53.5C89 61 86 67 78.5 69.5zM76.6 78C81 72.6 86.6 72 91.5 76C87.2 81.4 81.6 82 76.6 78z" fill={LEAF} />
          <ellipse cx="70.5" cy="93" rx="7.6" ry="5.8" transform="rotate(-16 70.5 93)" fill={INK} />
        </g>
      </>
    ),
  },
  capivara: {
    background: '#cfe3dc',
    art: (
      <>
        <path data-p="body" data-o="50 104" d={shoulders(32, 76)} fill="#8a5b3c" />
        <g data-p="head" data-o="50 82">
          <Both><g data-p="ear" data-o="30 38"><ellipse cx="27" cy="33" rx="7" ry="8" fill="#744a30" /></g></Both>
          <path d={dome({ t: 24, m: 66, b: 86, w: 30, top: 24, above: 32, below: 13, bottom: 18 })} fill="#a9724b" />
          <g data-p="face">
            <path d={dome({ t: 55, m: 69.5, b: 82.5, w: 23, top: 14.5, above: 9, below: 8.5, bottom: 13.5 })} fill="#c08a60" />
            <g data-p="look">
              <g data-c="eyes">
                {[36, 64].map((x) => <g key={x} data-p="eye"><path d={`M${x - 4.7} 47.5a4.7 4.7 0 0 0 9.4 0z`} fill={INK} /><path d={`M${x - 6} 47H${x + 6}`} stroke={INK} strokeWidth="3" strokeLinecap="round" fill="none" /><circle cx={x + 1.5} cy="49.7" r="1.3" fill={PAPER} opacity="0" data-p="glint" /></g>)}
              </g>
            </g>
            <Both><ellipse cx="43" cy="62.5" rx="3.2" ry="2.3" fill="#5a3722" /></Both>
            <Smile y={72} w={7} stem={5} stroke="#5a3722" />
            <Brows x={36} y={39.6} stroke="#5a3722" />
          </g>
          <g data-p="prop" data-o="50 25">
            <circle cx="50" cy="17.5" r="8.8" fill="#e9893d" />
            <path d="M50 9.6C52 5.2 56.4 4 60.4 5.8C58.4 9.8 54.2 11.6 50 9.6z" fill={LEAF} />
          </g>
        </g>
      </>
    ),
  },
  tucano: {
    background: MUSTARD,
    art: (
      <>
        <path data-p="body" data-o="46 104" d="M14 140V104C14 91 22 88 22 72C22 62 31 56 46 56S70 62 70 72C70 88 78 91 78 104V140Z" fill={INK} />
        <g data-p="head" data-o="46 78">
          <g data-p="tuft" data-o="46 20"><path d="M45 24C40 18.5 38.6 13 40.4 7.6C44.4 10 46.6 12.8 47.4 16C49 12.2 52 10 56.2 9.6C55.8 15.2 53.4 20 49.4 24z" fill={INK} /></g>
          <path d={dome({ x: 46, t: 18, m: 48, b: 92, w: 28, top: 18, above: 17, below: 24, bottom: 15 })} fill={INK} />
          <path d={dome({ x: 44.5, t: 52, m: 67, b: 87, w: 18.5, top: 11, above: 8, below: 11, bottom: 10 })} fill={PAPER} />
          <circle cx="41" cy="44" r="10.4" fill="#7db9c4" />
          <g data-p="look">
            <g data-c="eyes">
              <ellipse cx="42" cy="44" rx="5.2" ry="6" fill={INK} />
              <circle cx="44" cy="41.5" r="1.9" fill={PAPER} />
            </g>
          </g>
          <g opacity="0" data-p="brows" fill="none" stroke={PAPER} strokeWidth="2.4" strokeLinecap="round"><path data-p="brow" d="M34.6 30.6Q41 26.4 47.6 30" /></g>
          <g data-p="jaw" data-o="57 56">
            <path d="M55 53C66 49 80 51 88.4 60C81.4 66.2 65.6 67.4 58.4 63.2C55.6 61.6 54.4 57.4 55 53z" fill={CLAY} />
          </g>
          <g data-p="beak" data-o="57 52">
            <path d="M55 37C70 29 92 35 93 56C93.3 60.6 90 62 87 59.6C78.6 53.4 68 53.4 56 56.4C52 50.4 51.8 42.4 55 37z" fill="#ec8436" />
            <path d="M87.19 41.12C90.51 44.75 92.70 49.70 93 56C93.3 60.6 90 62 87 59.6C85.91 58.79 84.78 58.09 83.61 57.49C83.21 51.49 81.69 44.72 87.19 41.12z" fill={INK} />
          </g>
        </g>
      </>
    ),
  },
  raposa: {
    background: '#d9e8e7',
    art: (
      <>
        <path data-p="body" data-o="50 104" d={shoulders(30, 77)} fill="#d8683a" />
        <g data-p="head" data-o="50 78">
          <Both>
            <g data-p="ear" data-o="30 38">
              <path d="M22.5 45C17.6 34 18 23.4 21.4 14.4C30.6 16.6 38.4 22 43.5 31z" fill="#d8683a" />
              <path d="M25.6 37C23.4 30.6 23.4 25.4 24.8 20.4C30.2 22.4 34.4 25.8 37.6 30.6z" fill={INK} />
            </g>
          </Both>
          {/* The white jaw sits under the orange mask, so the two share one outline and no orange line leaks around it. */}
          <path d="M19 48H81C81 62 67 82 50 82S19 62 19 48z" fill={PAPER} />
          <Edge d="M19.9 48C19.9 61.6 33.5 81.1 50 81.1S80.1 61.6 80.1 48" />
          <path d="M50 23C67 23 80.4 33 81 47.6C81 48.6 81 49.6 80.8 50.6C71 49.4 59.4 54 50 66.4C40.6 54 29 49.4 19.2 50.6C19 49.6 19 48.6 19 47.6C19.6 33 33 23 50 23z" fill="#e97d4a" />
          <g data-p="face">
            <Eyes gap={13} y={50} r={4.4} />
            <Nose y={62.6} w={5.6} tall={5.8} />
            <Smile y={72.4} w={4.2} stem={3.4} />
            <Brows x={36.6} y={40} />
          </g>
        </g>
        <g data-p="prop" data-o="50 90">
          <path d="M25 83.4C37 90 63 90 75 83.4C79 85.8 80 91 77.4 95.4C63 102.6 37 102.6 22.6 95.4C20 91 21 85.8 25 83.4z" fill={OLIVE} />
          <Both><path d="M44.4 88.6L43.4 99.6M34.2 87L31.6 97.8" fill="none" stroke={LIME} strokeWidth="2.6" /></Both>
        </g>
      </>
    ),
  },
  axolote: {
    background: '#e9e4f4',
    art: (
      <>
        <path data-p="body" data-o="50 104" d={shoulders(26, 78)} fill="#f3a9ac" />
        <g data-p="head" data-o="50 80">
          <Both>
            <g fill="none" stroke="#d9606d" strokeWidth="6" strokeLinecap="round">
              <path data-p="gill" data-o="29 44" d="M30 45C22 42 16.6 35.6 16 27.4" />
              <path data-p="gill" data-o="24 54" d="M26 54C18 54.6 12 51.6 9.4 45.8" />
              <path data-p="gill" data-o="28 64" d="M29 63C23 68.4 16.6 70 10.8 67.4" />
            </g>
          </Both>
          <path data-p="tuft" data-o="50 30" d="M50 32C44.4 25.6 44.8 18.4 50 13C55.2 18.4 55.6 25.6 50 32z" fill="#f3a9ac" />
          <path d={dome({ t: 27, m: 54, b: 81.5, w: 30, top: 19, above: 16, below: 16, bottom: 18 })} fill="#f8c1c2" />
          <g data-p="face">
            <Eyes gap={16} y={52} r={4.2} />
            <Cheeks gap={21.5} y={62} fill="#ee8f98" />
            <path data-p="mouth" data-o="50 61" d="M41.5 61Q50 70 58.5 61" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
            <Brows x={34.4} y={42} />
          </g>
        </g>
      </>
    ),
  },
  gato: {
    background: PEACH,
    art: (
      <>
        <path data-p="body" data-o="50 104" d={shoulders(29, 77)} fill="#5d6673" />
        <g data-p="head" data-o="50 80">
          <Both>
            <g data-p="ear" data-o="30 38">
              <path d="M21.4 46C17.2 34 18 23.4 22 14.4C31 17.2 38.4 22.4 43 30z" fill="#5d6673" />
              <path d="M26 35.6C24 30.4 24.2 25.8 25.4 22C30 23.8 33.6 26.6 36.4 30.4z" fill="#f3a9ac" />
            </g>
          </Both>
          <path d={dome({ t: 23, m: 53, b: 82, w: 32, top: 19, above: 18, below: 15, bottom: 18 })} fill="#74808f" />
          <path d="M50 27.4V34.6M43.4 28.6L44.4 33.4M56.6 28.6L55.6 33.4" fill="none" stroke="#5d6673" strokeWidth="3.2" strokeLinecap="round" />
          <g data-p="face">
            <path d={dome({ t: 58, m: 69, b: 79.4, w: 15, top: 9.5, above: 6.4, below: 6.2, bottom: 9 })} fill={PAPER} />
            <g data-p="prop" data-o="50 50">
              <Both><circle cx="36" cy="50" r="10.5" fill={PAPER} /></Both>
            </g>
            <Eyes gap={14} y={50} r={4.3} />
            <g data-p="prop" data-o="50 50" fill="none" stroke={INK} strokeWidth="2.6">
              <Both><circle cx="36" cy="50" r="10.5" /></Both>
              <path d="M46.2 48.4Q50 45.6 53.8 48.4" />
            </g>
            <Nose y={63} w={4} tall={4} fill={CLAY} />
            <Smile y={70.4} w={4.6} stem={2.8} />
            <Brows x={35.4} y={36.2} />
          </g>
        </g>
      </>
    ),
  },
  sapo: {
    background: '#f6dcc6',
    art: (
      <>
        <path data-p="body" data-o="50 104" d={shoulders(32, 77)} fill="#5e8a3c" />
        <g data-p="head" data-o="50 81">
          <Both><g data-p="bulge" data-o="31 44"><circle cx="31" cy="33" r="13" fill="#7fab4d" /></g></Both>
          <path d={dome({ t: 33, m: 58, b: 83, w: 35, top: 22, above: 15, below: 15, bottom: 20 })} fill="#7fab4d" />
          <g data-c="eyes">
            {[31, 69].map((x) => <g key={x} data-p="eye"><circle cx={x} cy="32.5" r="8.8" fill={PAPER} /></g>)}
            <g data-p="look">
              {[31, 69].map((x) => <g key={x} data-p="eye"><ellipse cx={x} cy="32.5" rx="4.6" ry="5.4" fill={INK} /><circle cx={x + 1.6} cy="30.5" r="1.66" fill={PAPER} /></g>)}
            </g>
          </g>
          <g data-p="face">
            {/* The chin starts exactly at the mouth line. */}
            <path data-p="chin" data-o="50 66" d="M26.4 60.4Q50 74.6 73.6 60.4C72 71.4 63 79.6 50 79.6S28 71.4 26.4 60.4z" fill="#dfeab0" />
            <path data-p="mouth" data-o="50 66" d="M26.4 60.4Q50 74.6 73.6 60.4" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
            <Cheeks gap={27} y={54} r={4.2} fill="#e8a27c" />
            <Both><circle cx="46.6" cy="51.5" r="1.3" fill={INK} /></Both>
          </g>
          <Brows x={31} y={20.6} stroke="#46692c" />
        </g>
        <g data-p="prop" data-o="50 90">
          <Both><path d="M50 90L39.4 84.4C37.8 83.6 36.4 84.4 36.4 86.2V93.8C36.4 95.6 37.8 96.4 39.4 95.6z" fill={CLAY} /></Both>
          <circle cx="50" cy="90" r="3.7" fill="#b8512f" />
        </g>
      </>
    ),
  },
  pinguim: {
    background: '#b9d5dc',
    art: (
      <>
        <g data-p="body" data-o="50 104">
          <path d={shoulders(31, 74)} fill="#2f4555" />
          <path d="M32 102C32 91 39 86 50 86S68 91 68 102C68 110.4 62.4 113 50 113S32 110.4 32 102z" fill={PAPER} />
        </g>
        <g data-p="head" data-o="50 80">
          <path d={dome({ t: 19, m: 51, b: 83, w: 32, top: 20, above: 19, below: 19, bottom: 18 })} fill="#2f4555" />
          <g data-p="face">
            <path d="M50 44.4C54 35.4 61 32.2 67 35.2C74.4 38.9 76 47 74 56C71.2 68.6 62 78 50 78S28.8 68.6 26 56C24 47 25.6 38.9 33 35.2C39 32.2 46 35.4 50 44.4z" fill={PAPER} />
            <Eyes gap={12} y={50} r={4.5} />
            <Cheeks gap={17} y={61} />
            <path data-p="jaw" data-o="50 60" d="M43.4 60.4H56.6C54.8 65 52.6 67 50 67S45.2 65 43.4 60.4z" fill="#c9762a" />
            <path d="M42.4 60.6C44.6 57.2 47.2 56 50 56S55.4 57.2 57.6 60.6C55.4 62.6 52.8 63.4 50 63.4S44.6 62.6 42.4 60.6z" fill="#ec9a3c" />
            <Brows x={37.4} y={41.4} />
          </g>
          <g data-p="prop" data-o="50 52">
            {/* Same curve as the head, one unit outside it: the band rests on the head with no gap. */}
            <path d="M17 52C17 32 29.6 18 50 18S83 32 83 52" fill="none" stroke={CLAY} strokeWidth="5" strokeLinecap="round" />
            <Both><g data-p="cup" data-o="17 53"><rect x="11" y="42.5" width="12" height="21" rx="6" fill={CLAY} /></g></Both>
          </g>
        </g>
      </>
    ),
  },
  lhama: {
    background: '#dbe6b4',
    art: (
      <>
        <g data-p="head" data-o="50 92">
          <path d="M35 60H65L66.6 100H33.4z" fill="#efe3cd" />
          <Both>
            <g data-p="ear" data-o="34 28">
              <path d="M31.4 33C26 25.4 26.2 15.4 31 9.2C37.6 13 41.6 20.2 41.4 28.6z" fill="#efe3cd" />
              <path d="M33 27C30.4 22.4 30.6 18.2 32.2 15.2C35.2 18 36.8 21.6 37.2 25.4z" fill={PEACH} />
            </g>
          </Both>
          <path d={dome({ t: 24, m: 50, b: 78, w: 23, top: 15, above: 15, below: 16, bottom: 13 })} fill="#f8f0e0" />
          <Edge d={dome({ t: 24.9, m: 50, b: 77.1, w: 22.1, top: 14.4, above: 14.5, below: 15.5, bottom: 12.5 })} stroke="#eadbc0" />
          <g data-p="tuft" data-o="50 30" fill="#e2d2b5">
            <circle cx="39" cy="27" r="7" /><circle cx="61" cy="27" r="7" /><circle cx="50" cy="22.5" r="8.5" />
          </g>
          <g data-p="face">
            <Eyes gap={13} y={48} r={4.3} />
            <Cheeks gap={17.4} y={57} r={3.8} />
            <g data-p="muzzle" data-o="50 62">
              <path d={dome({ t: 55, m: 65.6, b: 75.4, w: 13, top: 8.4, above: 6.2, below: 5.8, bottom: 7.8 })} fill="#efdcc0" />
              <Nose y={59.6} w={4.2} tall={4} fill="#7a5237" />
              <Smile y={67.4} w={4.5} stem={3} stroke="#7a5237" />
            </g>
            <Brows x={36.6} y={39.4} w={4} stroke="#7a5237" />
          </g>
        </g>
        <g data-p="body" data-o="50 104">
          <path d="M22 140V104C22 93 27.4 87.4 34 84C40 89.6 60 89.6 66 84C72.6 87.4 78 93 78 104V140z" fill={CLAY} />
          <path d="M28.6 91.4C39 98.6 61 98.6 71.4 91.4" fill="none" stroke={MUSTARD} strokeWidth="3.2" strokeLinecap="round" />
        </g>
      </>
    ),
  },
  polvo: {
    background: '#f3d98a',
    art: (
      <>
        <Both>
          <g fill="none" stroke="#7a5a9c" strokeWidth="10" strokeLinecap="round">
            <path data-p="arm" data-o="34 76" d="M36 72C34.4 86.4 23 90 18.4 80.4" />
            <path data-p="arm" data-o="44 80" d="M44 76C44 88 40 96 33 103L25 112.2" />
          </g>
        </Both>
        <g data-p="head" data-o="50 82">
          <path d="M50 14C71 14 83 28 83 47C83 60 78 67 74 75C71 81.4 61 84 50 84S29 81.4 26 75C22 67 17 60 17 47C17 28 29 14 50 14z" fill="#9273b4" />
          <g fill="#b39acb"><circle cx="33" cy="29" r="4" /><circle cx="42" cy="23" r="2.6" /><circle cx="27.6" cy="38" r="2.2" /></g>
          <g data-p="face">
            <Eyes gap={12} y={51} r={5} />
            <Cheeks gap={21} y={61} fill="#dc9ab8" />
            <g data-p="mouth" data-o="50 65">
              <ellipse cx="50" cy="65" rx="4.2" ry="5" fill={INK} />
              <path d="M47 68.4C47.8 66.6 48.8 66 50 66S52.2 66.6 53 68.4C52.2 69.5 51.2 70 50 70S47.8 69.5 47 68.4z" fill={CLAY} />
            </g>
            <Brows x={37.4} y={40.6} />
          </g>
        </g>
      </>
    ),
  },
  onca: {
    background: '#a9c08a',
    art: (
      <>
        <g data-p="body" data-o="50 104">
          <path d={shoulders(30, 77)} fill="#e2a23c" />
          <g fill="#7a4a1e"><Both><circle cx="32.5" cy="91" r="2.6" /><circle cx="43.6" cy="94.4" r="2.6" /></Both></g>
        </g>
        <g data-p="head" data-o="50 80">
          <Both><g data-p="ear" data-o="31 38"><circle cx="26" cy="30" r="10" fill="#e2a23c" /><circle cx="26" cy="30" r="5" fill={INK} /></g></Both>
          <path d={dome({ t: 21, m: 52, b: 83, w: 32, top: 20, above: 18, below: 18, bottom: 18 })} fill="#f2bb52" />
          <g fill="#7a4a1e">
            <ellipse cx="50" cy="29" rx="2.6" ry="3.6" />
            <Both>
              <ellipse cx="41" cy="31" rx="2.2" ry="3.2" transform="rotate(-18 41 31)" />
              <circle cx="24.4" cy="50" r="2.3" /><circle cx="25.8" cy="59.6" r="2" /><circle cx="30.4" cy="68" r="2.2" />
            </Both>
          </g>
          <g data-p="face">
            <Eyes gap={12} y={49} r={4.6} />
            <path d={dome({ t: 58, m: 69.4, b: 80.4, w: 15.4, top: 9.8, above: 6.6, below: 6.6, bottom: 9.4 })} fill={PAPER} />
            <Nose y={61.4} w={5.8} tall={5.4} fill={CLAY} />
            <Smile y={71.4} w={4.8} stem={3.6} />
            <Brows x={37.4} y={39.6} />
          </g>
        </g>
      </>
    ),
  },
  preguica: {
    background: '#c9dfe8',
    art: (
      <>
        <path data-p="body" data-o="50 104" d={shoulders(32, 76)} fill="#8f7a62" />
        <g data-p="head" data-o="50 82">
          <path data-p="tuft" data-o="49 20" d="M44.6 24C42.6 16 45 9.6 50.6 6.4C52.4 9.4 52.6 12.2 51.8 14.8C54.6 13 57.6 12.8 60.4 14C58.8 19 55.8 22.4 51.6 24z" fill="#8f7a62" />
          <path d={dome({ t: 18, m: 51, b: 84, w: 34, top: 21, above: 19, below: 18, bottom: 20 })} fill="#a8927a" />
          <g data-p="face">
            <path d={dome({ t: 30, m: 53, b: 78, w: 26, top: 17, above: 14, below: 13, bottom: 16 })} fill="#f1e4cf" />
            <Both><ellipse cx="36.6" cy="53.4" rx="10" ry="6.8" transform="rotate(-24 36.6 53.4)" fill="#6f5b46" /></Both>
            <Eyes gap={12} y={52} r={3.9} />
            <ellipse cx="50" cy="60.4" rx="5" ry="3.6" fill={INK} />
            <path data-p="mouth" data-o="50 67.6" d="M41 67.6Q50 74.6 59 67.6" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
            <Brows x={37.6} y={41.6} stroke="#6f5b46" />
          </g>
        </g>
        <g data-p="prop" data-o="50 104">
          <path d="M50 87.6C39.4 82.4 30.4 82.8 22 89.4V108H78V89.4C69.6 82.8 60.6 82.4 50 87.6z" fill={OLIVE} />
          <Both><path d="M48 90.4C40 86.8 33 87.4 26 92.2V105H48z" fill={PAPER} /></Both>
          <path data-p="page" data-o="50 100" d="M52 90.4C60 86.8 67 87.4 74 92.2V105H52z" fill="#e8e4d6" opacity="0" />
        </g>
      </>
    ),
  },
}
