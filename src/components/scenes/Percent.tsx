import './percent.css'

/**
 * A result in one figure: the number, large, and one solid line filled up to it. `mark` is where the goal sits on the same
 * line. Animated by the scene around it, which slides `.k-percent-fill` in and counts `.k-percent-value`.
 */
export default function Percent({ value, mark }: { value: number; mark?: number }) {
  return (
    <div className="k-percent" data-enter>
      <p className="k-percent-text"><span className="k-percent-value">{value}</span><small>%</small></p>
      <div className="k-percent-line" aria-hidden="true">
        <span className="k-percent-track"><i className="k-percent-fill" style={{ transform: `translate3d(${value - 100}%, 0, 0)` }} /></span>
        {mark === undefined ? null : <span className="k-percent-mark" style={{ left: `${mark}%` }} />}
      </div>
    </div>
  )
}
