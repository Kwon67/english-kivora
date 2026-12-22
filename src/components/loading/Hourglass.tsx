import { useId } from 'react'

/*
 * An hourglass that really runs, centred on 0,0. The two bulbs are the same path turned half a turn, and each holds one
 * body of sand cut to its shape: moving the sand's surface is all it takes to drain one and fill the other. The surface
 * is worked out by scripts/loading/hourglass-sand.mjs so what leaves the top is exactly what lands below, and so the
 * sand slides over when the glass turns. After half a turn the picture is the first one again, which is why the loop
 * has no seam.
 *
 * The glass is a stroke drawn over the sand's edge, so no grain ever shows outside it.
 */
const BULB = 'M-13 -21.4V-14.2C-13 -7.2 -2.5 -6.6 -2.5 0H2.5C2.5 -6.6 13 -7.2 13 -14.2V-21.4Z'
const GLASS = 'M-13 -21.4V-14.2C-13 -7.2 -2.5 -6.6 -2.5 0S-13 7.2 -13 14.2V21.4M13 -21.4V-14.2C13 -7.2 2.5 -6.6 2.5 0S13 7.2 13 14.2V21.4'

/** Two halves that lean apart, so the surface can be level, a hollow or a heap. They overlap a hair at the seam. */
function Sand({ part }: { part: 'top' | 'low' }) {
  return (
    <g className={`k-sand k-sand--${part}`}>
      <path className="k-sand-l" d="M.4 0H-40V60H.4z" />
      <path className="k-sand-r" d="M-.4 0H40V60H-.4z" />
    </g>
  )
}

export default function Hourglass() {
  const id = useId()
  return (
    <g className="k-glass">
      <defs>
        <clipPath id={`${id}t`}><path d={BULB} /></clipPath>
        <clipPath id={`${id}l`}><path d={BULB} transform="scale(1 -1)" /></clipPath>
      </defs>
      <path className="k-glass-air" d={BULB} />
      <path className="k-glass-air" d={BULB} transform="scale(1 -1)" />
      <g clipPath={`url(#${id}t)`}><g transform="translate(0 -11)"><Sand part="top" /></g></g>
      <g clipPath={`url(#${id}l)`}>
        <g className="k-sand-fall"><path className="k-sand-thread" d="M0 -1V24" /><path className="k-sand-grains" d="M0 0V24" /></g>
        <g transform="translate(0 11)"><Sand part="low" /></g>
      </g>
      <path className="k-glass-wall" d={GLASS} />
      <path className="k-glass-cap" d="M-15.4 -23.6H15.4M-15.4 23.6H15.4" />
    </g>
  )
}
