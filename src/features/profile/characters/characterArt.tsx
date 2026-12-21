import type { ReactNode } from 'react'
import type { KivoraCharacterId } from './characters'

/*
 * Kivora's own cast, drawn on a 100 x 100 stage. Flat fills only: no gradients, shadows or outlines.
 * Every figure keeps the same skeleton (shoulders cut by the round frame, one head, eyes on y≈50) so the
 * twelve read as one family. `data-c="figure"` pops when picked and `data-c="eyes"` blinks (see profile.css).
 */
const INK = '#1d2019'
const PAPER = '#fbfaf5'
const OLIVE = '#40552f'
const LIME = '#d6ee7c'
const MUSTARD = '#f1cd5c'
const PEACH = '#f2b89a'
const CLAY = '#d9704c'

function Eyes({ left = 39, right = 61, y = 50, r = 4.6 }: { left?: number; right?: number; y?: number; r?: number }) {
  return (
    <g data-c="eyes">
      {[left, right].map((x) => (
        <g key={x}>
          <ellipse cx={x} cy={y} rx={r} ry={r * 1.18} fill={INK} />
          <circle cx={x + r * 0.34} cy={y - r * 0.42} r={r * 0.36} fill={PAPER} />
        </g>
      ))}
    </g>
  )
}

function Cheeks({ left = 31, right = 69, y = 60, fill = PEACH, r = 4.4 }: { left?: number; right?: number; y?: number; fill?: string; r?: number }) {
  return <>{[left, right].map((x) => <ellipse key={x} cx={x} cy={y} rx={r} ry={r * 0.68} fill={fill} />)}</>
}

function Smile({ x = 50, y = 62, w = 5, stroke = INK }: { x?: number; y?: number; w?: number; stroke?: string }) {
  return <path d={`M${x - w} ${y}q${w / 2} ${w * 0.8} ${w} 0q${w / 2} ${w * 0.8} ${w} 0`} fill="none" stroke={stroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
}

export const CHARACTER_ART: Record<KivoraCharacterId, { background: string; art: ReactNode }> = {
  panda: {
    background: LIME,
    art: (
      <>
        <path d="M20 104c0-19 13-27 30-27s30 8 30 27z" fill={INK} />
        <circle cx="26" cy="29" r="10.5" fill={INK} />
        <circle cx="74" cy="29" r="10.5" fill={INK} />
        <path d="M50 20c20 0 32 13 32 31S69 82 50 82 18 69 18 51s12-31 32-31z" fill={PAPER} />
        <ellipse cx="36.5" cy="50" rx="9" ry="10.5" transform="rotate(24 36.5 50)" fill={INK} />
        <ellipse cx="63.5" cy="50" rx="9" ry="10.5" transform="rotate(-24 63.5 50)" fill={INK} />
        <g data-c="eyes">
          <circle cx="38.5" cy="49" r="3.6" fill={PAPER} />
          <circle cx="61.5" cy="49" r="3.6" fill={PAPER} />
        </g>
        <path d="M45.5 60.5h9c1 0 1.5 1 .8 1.8l-3.7 3.5a2.3 2.3 0 0 1-3.2 0l-3.7-3.5c-.7-.8-.2-1.8.8-1.8z" fill={INK} />
        <path d="M50 66.5v2.5m-5 .6q2.5 3 5-.6q2.5 3.6 5 .6" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M60 92c8-1 17-6 23-16" fill="none" stroke={OLIVE} strokeWidth="3.6" strokeLinecap="round" />
        <path d="M82 77c-1-8 3-14 11-16 1 8-3 14-11 16zM77 83c5-3 11-3 16 2-5 4-11 4-16-2z" fill="#668241" />
      </>
    ),
  },
  capivara: {
    background: '#cfe3dc',
    art: (
      <>
        <path d="M18 104c0-21 14-29 32-29s32 8 32 29z" fill="#8a5b3c" />
        <ellipse cx="27" cy="33" rx="7" ry="8" fill="#744a30" />
        <ellipse cx="73" cy="33" rx="7" ry="8" fill="#744a30" />
        <path d="M50 24c17 0 27 9 28 26l2 17c1 12-10 19-30 19s-31-7-30-19l2-17c1-17 11-26 28-26z" fill="#a9724b" />
        <path d="M50 55c15 0 24 5 24 15s-9 16-24 16-24-6-24-16 9-15 24-15z" fill="#c08a60" />
        <g data-c="eyes">
          <path d="M30 47h12M58 47h12" stroke={INK} strokeWidth="3" strokeLinecap="round" fill="none" />
          <path d="M31.5 47.5a4.7 4.7 0 0 0 9 0zM59.5 47.5a4.7 4.7 0 0 0 9 0z" fill={INK} />
        </g>
        <ellipse cx="43" cy="63" rx="3.2" ry="2.3" fill="#5a3722" />
        <ellipse cx="57" cy="63" rx="3.2" ry="2.3" fill="#5a3722" />
        <path d="M50 67v4m-7 1.5q3.5 4 7-1.5q3.5 5.5 7 1.5" fill="none" stroke="#5a3722" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="50" cy="16.5" r="9.5" fill="#e9893d" />
        <path d="M50 8c2-5 7-6 11-4-2 4-6 6-11 4z" fill="#668241" />
      </>
    ),
  },
  tucano: {
    background: MUSTARD,
    art: (
      <>
        <path d="M17 104c0-24 12-33 29-33s29 9 29 33z" fill={INK} />
        <path d="M46 18c18 0 28 13 28 30S63 82 46 82 17 67 17 48s11-30 29-30z" fill={INK} />
        <path d="M44 53c14 0 21 8 19 21-2 11-10 17-20 17s-19-6-20-18c-1-12 7-20 21-20z" fill={PAPER} />
        <path d="M40 15c0-6 3-9 7-10 0 3 1 4 3 5 1-2 3-3 6-3-1 5-4 9-8 12z" fill={INK} />
        <circle cx="43" cy="45" r="11" fill="#7db9c4" />
        <g data-c="eyes">
          <ellipse cx="44" cy="45" rx="5.2" ry="6" fill={INK} />
          <circle cx="46" cy="42.5" r="1.9" fill={PAPER} />
        </g>
        <path d="M56 38c20-6 38 2 39 20 .3 5-4 6-7 3-7-6-17-6-30-5-5-5-6-12-2-18z" fill="#ec8436" />
        <path d="M58 56c13-1 23-1 30 5-6 4-22 5-28 1-2-1-3-4-2-6z" fill={CLAY} />
        <path d="M95 58c.3 5-4 6-7 3-2-2-4-3-7-4 1-5 4-9 9-11 3 3 5 7 5 12z" fill={INK} />
      </>
    ),
  },
  raposa: {
    background: '#d9e8e7',
    art: (
      <>
        <path d="M20 104c0-19 13-27 30-27s30 8 30 27z" fill="#d8683a" />
        <path d="M22 43c-5-12-5-23-2-31 10 2 18 8 23 17zM78 43c5-12 5-23 2-31-10 2-18 8-23 17z" fill="#d8683a" />
        <path d="M25 34c-2-6-2-11-1-15 5 2 9 5 12 10zM75 34c2-6 2-11 1-15-5 2-9 5-12 10z" fill={INK} />
        <path d="M50 23c17 0 30 10 31 26 1 11-14 33-31 33S18 60 19 49c1-16 14-26 31-26z" fill="#e97d4a" />
        <path d="M19 50c10-1 22 3 31 16 9-13 21-17 31-16 0 11-14 32-31 32S19 61 19 50z" fill={PAPER} />
        <Eyes left={37} right={63} y={50} r={4.4} />
        <path d="M45 65.5c0-2 2-3 5-3s5 1 5 3-3 5-5 5-5-3-5-5z" fill={INK} />
        <path d="M22 84c9 6 47 6 56 0 3 3 3 7 1 10-10 6-48 6-58 0-2-3-2-7 1-10z" fill={OLIVE} />
        <path d="M62 91l11-2 3 15H64z" fill="#668241" />
      </>
    ),
  },
  axolote: {
    background: '#e9e4f4',
    art: (
      <>
        <path d="M24 104c0-18 10-26 26-26s26 8 26 26z" fill="#f3a9ac" />
        <g fill="none" stroke="#d9606d" strokeWidth="6.5" strokeLinecap="round">
          <path d="M24 42C16 40 10 34 9 26M21 53C13 54 7 51 4 46M24 64c-6 5-12 6-17 4" />
          <path d="M76 42c8-2 14-8 15-16M79 53c8 1 14-2 17-7M76 64c6 5 12 6 17 4" />
        </g>
        <path d="M50 26c21 0 33 11 33 27S69 82 50 82 17 69 17 53s12-27 33-27z" fill="#f8c1c2" />
        <Eyes left={33} right={67} y={52} r={4.2} />
        <Cheeks left={27} right={73} y={63} fill="#ee8f98" />
        <path d="M41 61q9 9 18 0" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M50 26c-2-6 0-11 4-14 4 4 4 9 1 14z" fill="#f3a9ac" />
      </>
    ),
  },
  gato: {
    background: PEACH,
    art: (
      <>
        <path d="M21 104c0-19 12-27 29-27s29 8 29 27z" fill="#5d6673" />
        <path d="M21 45c-4-12-3-24 1-32 9 3 16 8 20 15zM79 45c4-12 3-24-1-32-9 3-16 8-20 15z" fill="#5d6673" />
        <path d="M26 33c-2-5-1-9 0-12 4 2 7 4 9 8zM74 33c2-5 1-9 0-12-4 2-7 4-9 8z" fill="#f3a9ac" />
        <path d="M50 23c19 0 32 12 32 30S68 82 50 82 18 71 18 53s13-30 32-30z" fill="#74808f" />
        <path d="M44 23.5h12l-2 11c-1 3-7 3-8 0z" fill="#5d6673" />
        <path d="M50 58c10 0 16 5 16 12s-7 12-16 12-16-5-16-12 6-12 16-12z" fill={PAPER} />
        <circle cx="36" cy="50" r="10.5" fill={PAPER} />
        <circle cx="64" cy="50" r="10.5" fill={PAPER} />
        <Eyes left={36.5} right={63.5} y={50.5} r={4.3} />
        <g fill="none" stroke={INK} strokeWidth="2.6">
          <circle cx="36" cy="50" r="10.5" />
          <circle cx="64" cy="50" r="10.5" />
          <path d="M46.5 49q3.5-2.5 7 0" />
        </g>
        <path d="M46.5 63h7l-3.5 4z" fill={CLAY} />
        <Smile y={69} w={4.6} />
      </>
    ),
  },
  sapo: {
    background: '#f6dcc6',
    art: (
      <>
        <path d="M18 104c0-19 14-27 32-27s32 8 32 27z" fill="#5e8a3c" />
        <circle cx="31" cy="33" r="13" fill="#7fab4d" />
        <circle cx="69" cy="33" r="13" fill="#7fab4d" />
        <path d="M50 33c22 0 35 10 35 25S70 83 50 83 15 73 15 58s13-25 35-25z" fill="#7fab4d" />
        <path d="M50 62c14 0 24 3 26 8-5 8-14 13-26 13s-21-5-26-13c2-5 12-8 26-8z" fill="#dfeab0" />
        <circle cx="31" cy="32" r="8.6" fill={PAPER} />
        <circle cx="69" cy="32" r="8.6" fill={PAPER} />
        <Eyes left={32} right={68} y={32.5} r={4.6} />
        <path d="M27 60q23 15 46 0" fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
        <Cheeks left={23} right={77} y={55} fill="#e8a27c" />
        <circle cx="47" cy="51" r="1.3" fill={INK} />
        <circle cx="53" cy="51" r="1.3" fill={INK} />
        <path d="M50 88l-12-6v13zM50 88l12-6v13z" fill={CLAY} />
        <circle cx="50" cy="88.5" r="3.6" fill="#b8512f" />
      </>
    ),
  },
  pinguim: {
    background: '#b9d5dc',
    art: (
      <>
        <path d="M19 104c0-22 13-30 31-30s31 8 31 30z" fill="#2f4555" />
        <path d="M32 104c0-13 7-20 18-20s18 7 18 20z" fill={PAPER} />
        <path d="M50 19c20 0 32 13 32 32S69 83 50 83 18 70 18 51s12-32 32-32z" fill="#2f4555" />
        <path d="M50 44c4-9 11-12 17-9 7 4 9 12 7 21-3 13-12 22-24 22S29 69 26 56c-2-9 0-17 7-21 6-3 13 0 17 9z" fill={PAPER} />
        <Eyes left={38} right={62} y={50} r={4.5} />
        <path d="M42.5 60c2-3 5-4 7.5-4s5.5 1 7.5 4c-2 4-5 6-7.5 6s-5.5-2-7.5-6z" fill="#ec9a3c" />
        <Cheeks left={33} right={67} y={61} />
        <path d="M18 47C18 26 31 13 50 13s32 13 32 34" fill="none" stroke={CLAY} strokeWidth="5" strokeLinecap="round" />
        <rect x="10.5" y="42" width="12" height="21" rx="6" fill={CLAY} />
        <rect x="77.5" y="42" width="12" height="21" rx="6" fill={CLAY} />
      </>
    ),
  },
  lhama: {
    background: '#dbe6b4',
    art: (
      <>
        <path d="M22 104c0-17 11-25 28-25s28 8 28 25z" fill={CLAY} />
        <path d="M26 93c14 5 34 5 48 0l2 6c-15 5-37 5-52 0z" fill={MUSTARD} />
        <path d="M35 58h30l3 24c-9 6-27 6-36 0z" fill="#efe3cd" />
        <path d="M31 30C24 22 24 11 29 5c7 4 11 12 11 21zM69 30c7-8 7-19 2-25-7 4-11 12-11 21z" fill="#efe3cd" />
        <path d="M31.5 24c-3-5-3-10-1.5-13 3 3 5 7 5.5 11zM68.5 24c3-5 3-10 1.5-13-3 3-5 7-5.5 11z" fill={PEACH} />
        <path d="M50 24c15 0 23 10 23 25S64 77 50 77 27 64 27 49s8-25 23-25z" fill="#f8f0e0" />
        <g fill="#e2d2b5">
          <circle cx="39" cy="26" r="7" /><circle cx="50" cy="21.5" r="8.5" /><circle cx="61" cy="26" r="7" />
        </g>
        <path d="M50 54c9 0 14 5 14 11.5S58 77 50 77s-14-5-14-11.5S41 54 50 54z" fill="#efdcc0" />
        <Eyes left={37} right={63} y={47} r={4.3} />
        <path d="M46 60h8l-4 4z" fill="#7a5237" />
        <Smile y={67} w={4.5} stroke="#7a5237" />
        <Cheeks left={32} right={68} y={56} />
      </>
    ),
  },
  polvo: {
    background: '#f3d98a',
    art: (
      <>
        <g fill="none" stroke="#7a5a9c" strokeWidth="11" strokeLinecap="round">
          <path d="M34 74c-2 12-12 16-22 11M66 74c2 12 12 16 22 11M43 78c0 10-4 17-11 22M57 78c0 10 4 17 11 22" />
        </g>
        <path d="M50 14c21 0 33 14 33 33 0 13-5 20-9 28-3 7-13 9-24 9s-21-2-24-9c-4-8-9-15-9-28 0-19 12-33 33-33z" fill="#9273b4" />
        <g fill="#b39acb">
          <circle cx="33" cy="28" r="4" /><circle cx="42" cy="22" r="2.6" /><circle cx="28" cy="37" r="2.2" />
        </g>
        <Eyes left={38} right={62} y={51} r={5} />
        <Cheeks left={29} right={71} y={61} fill="#dc9ab8" />
        <ellipse cx="50" cy="65" rx="4.2" ry="5" fill={INK} />
        <path d="M47.2 67.5a3.6 3.6 0 0 1 5.6 0c-.8 1.6-1.7 2.5-2.8 2.5s-2-.9-2.8-2.5z" fill={CLAY} />
      </>
    ),
  },
  onca: {
    background: '#a9c08a',
    art: (
      <>
        <path d="M20 104c0-19 13-27 30-27s30 8 30 27z" fill="#e2a23c" />
        <circle cx="26" cy="30" r="10" fill="#e2a23c" />
        <circle cx="74" cy="30" r="10" fill="#e2a23c" />
        <circle cx="26" cy="30" r="5" fill={INK} />
        <circle cx="74" cy="30" r="5" fill={INK} />
        <path d="M50 21c20 0 32 13 32 31S69 83 50 83 18 70 18 52s12-31 32-31z" fill="#f2bb52" />
        <g fill="#7a4a1e">
          <ellipse cx="50" cy="29" rx="2.6" ry="3.6" /><ellipse cx="41" cy="31" rx="2.2" ry="3.2" transform="rotate(-18 41 31)" />
          <ellipse cx="59" cy="31" rx="2.2" ry="3.2" transform="rotate(18 59 31)" /><circle cx="25" cy="50" r="2.3" />
          <circle cx="75" cy="50" r="2.3" /><circle cx="26" cy="60" r="2" /><circle cx="74" cy="60" r="2" />
          <circle cx="31" cy="68" r="2.2" /><circle cx="69" cy="68" r="2.2" />
        </g>
        <path d="M50 58c10 0 16 5 16 12s-7 13-16 13-16-6-16-13 6-12 16-12z" fill={PAPER} />
        <Eyes left={38} right={62} y={49} r={4.6} />
        <path d="M45 61.5h10c1 0 1.5 1 .8 1.9l-4 3.9a2.6 2.6 0 0 1-3.6 0l-4-3.9c-.7-.9-.2-1.9.8-1.9z" fill={CLAY} />
        <Smile y={71} w={4.8} />
        <g fill="#7a4a1e"><circle cx="33" cy="90" r="2.6" /><circle cx="44" cy="94" r="2.6" /><circle cx="57" cy="93" r="2.6" /><circle cx="68" cy="90" r="2.6" /></g>
      </>
    ),
  },
  preguica: {
    background: '#c9dfe8',
    art: (
      <>
        <path d="M18 104c0-20 14-28 32-28s32 8 32 28z" fill="#8f7a62" />
        <path d="M50 18c21 0 34 14 34 33S70 84 50 84 16 70 16 51s13-33 34-33z" fill="#a8927a" />
        <path d="M50 30c17 0 26 9 26 22S66 78 50 78 24 65 24 52s9-22 26-22z" fill="#f1e4cf" />
        <path d="M45 47c-5-2-14-1-20 6-1 5 2 9 6 9 7 0 13-6 14-15zM55 47c5-2 14-1 20 6 1 5-2 9-6 9-7 0-13-6-14-15z" fill="#6f5b46" />
        <Eyes left={38} right={62} y={52} r={3.9} />
        <ellipse cx="50" cy="60" rx="5" ry="3.6" fill={INK} />
        <path d="M41 67q9 7 18 0" fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M44 19c0-7 3-11 7-13 1 3 1 5 0 7 3-1 5-1 7 0-2 4-5 6-9 7z" fill="#8f7a62" />
        <path d="M22 90c8-8 17-8 28-3 11-5 20-5 28 3v14H22z" fill={OLIVE} />
        <path d="M27 92c7-5 14-5 21-1.5V104H27zM73 92c-7-5-14-5-21-1.5V104h21z" fill={PAPER} />
      </>
    ),
  },
}
