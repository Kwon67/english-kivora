import { MASTERY_FORMATS } from '../lib/dayLog'

/** Três folhas: cada uma é um jeito diferente em que a frase saiu certa de primeira. */
export default function LeafMeter({ filled }: { filled: number }) {
  return (
    <span className="kn-leaves" role="img" aria-label={filled >= MASTERY_FORMATS ? 'Dominada hoje' : `${filled} de ${MASTERY_FORMATS} jeitos`}>
      {Array.from({ length: MASTERY_FORMATS }, (_, index) => (
        <svg key={index} viewBox="0 0 12 22" width="12" height="22" data-on={index < filled || undefined} aria-hidden="true">
          <path d="M6 1C10 6 11 11.5 6 21C1 11.5 2 6 6 1Z" />
        </svg>
      ))}
    </span>
  )
}
