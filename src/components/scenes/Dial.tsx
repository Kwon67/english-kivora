import './dial.css'

const TICKS = 41
const round = (value: number) => Math.round(value * 100) / 100
const at = (percent: number, radius: number) => {
  const angle = Math.PI - (percent / 100) * Math.PI
  return [round(120 + Math.cos(angle) * radius), round(122 - Math.sin(angle) * radius)] as const
}

/** Half a dial of ticks, lit up to `value` percent. `mark` shows where a goal sits. Animated by the scene around it. */
export default function Dial({ value, mark }: { value: number; mark?: number }) {
  const lit = Math.round((value / 100) * (TICKS - 1))
  const [markX, markY] = at(mark ?? 0, 122)
  return (
    <div className="k-dial" data-enter>
      <svg viewBox="0 0 240 132" aria-hidden="true">
        {Array.from({ length: TICKS }, (_, index) => {
          const percent = (index / (TICKS - 1)) * 100
          const [x1, y1] = at(percent, index % 10 === 0 ? 88 : 94)
          const [x2, y2] = at(percent, 112)
          return <g key={index}><line className="k-dial-tick" x1={x1} y1={y1} x2={x2} y2={y2} />{index <= lit ? <line className="k-dial-tick" data-on x1={x1} y1={y1} x2={x2} y2={y2} /> : null}</g>
        })}
        {mark === undefined ? null : <circle className="k-dial-mark" cx={markX} cy={markY} r="4" />}
      </svg>
      <p className="k-dial-text"><span className="k-dial-value">{value}</span><small>%</small></p>
    </div>
  )
}
