import { figureSvg, translateAlong } from './iso-kit'
import { countdownPath, easeNeedle, ghostPath, handPath, nowPath, nowTip } from './frame'
import { ART, card, cardClip, keyHits, keys, pegClip, pegs } from './geometry'
import { GRADES } from './model'
import { CAP_TRAVEL, CARD_DROP, HEIGHT, P, PEG_SINK, WIDTH } from './view'

export type ClockPose = {
  word: string
  hand: number
  now: number
  ease: number
  /** 0 when the card is down in its slot, 1 when it stands up, due. */
  card: number
  pegs: number
  due: boolean
  /** 0-1 press depth per key. */
  press?: number[]
  ghost?: number | null
}

const fixed = (value: number) => Math.round(value * 100) / 100

/**
 * The whole figure as one SVG string, in painter's order, with every moving group marked by
 * data-part so the live component can find it. The server renders the resting pose with it.
 */
export function clockSvg(pose: ClockPose, label: string) {
  const tip = nowTip(pose.now)
  const body = [
    ART.base,
    `<defs><clipPath id="kv-clock-pegs"><path d="${pegClip}"/></clipPath><clipPath id="kv-clock-card"><path d="${cardClip}"/></clipPath></defs>`,
    `<g clip-path="url(#kv-clock-pegs)">${pegs.map((peg, index) => `<g data-part="peg" transform="${translateAlong(P, [0, 0, index < pose.pegs ? 0 : -PEG_SINK])}">${peg}</g>`).join('')}</g>`,
    ART.holder,
    `<g clip-path="url(#kv-clock-card)"><g data-part="card" transform="${translateAlong(P, [0, 0, -(1 - pose.card) * CARD_DROP])}">${card(pose.word)}</g></g>`,
    ART.posts,
    ART.knob,
    ART.dial,
    `<path data-part="countdown" class="clock-countdown" d="${countdownPath(pose.now, pose.hand)}"/>`,
    `<path data-part="ghost" class="iso-line clock-ghost" data-tone="mid" d="${pose.ghost == null ? '' : ghostPath(pose.ghost)}"/>`,
    `<path data-part="now" class="iso-line clock-now" data-tone="hi" data-free="" d="${nowPath(pose.now)}"/>`,
    `<circle data-part="now-tip" class="clock-now-tip" r="1.3" cx="${fixed(tip[0])}" cy="${fixed(tip[1])}"/>`,
    `<path data-part="hand" class="clock-hand" d="${handPath(pose.hand)}"/>`,
    ART.hub,
    ART.bed,
    ...[...keys.keys()].reverse().map(index => {
      const down = (pose.press?.[index] ?? 0) * CAP_TRAVEL
      return `<g data-part="key" data-grade="${GRADES[index]!.grade}" data-index="${index}" class="clock-key"><path class="clock-hit" d="${keyHits[index]}"/><g data-cap="" transform="${translateAlong(P, [0, 0, -down])}">${keys[index]}</g></g>`
    }),
    ART.wires,
    ART.tray,
    ART.ease,
    `<path data-part="ease" class="iso-line clock-ease" data-tone="hi" data-free="" d="${easeNeedle(pose.ease)}"/>`,
    ART.easeHub,
    `<g data-part="lamp"${pose.due ? ' data-due=""' : ''}>${ART.lamp}</g>`,
  ]
  return figureSvg({ width: WIDTH, height: HEIGHT, label, body, className: 'clock-svg' })
}

