import './waiting.css'
import type { KivoraCharacterId } from '@/features/profile/characters/characters'
import CharacterFigure from '@/features/profile/components/CharacterFigure'

const LINES = [
  { en: 'Just a moment.', pt: 'Só um momento.' },
  { en: 'Almost there.', pt: 'Quase lá.' },
  { en: 'Good things take time.', pt: 'Coisa boa leva tempo.' },
]

const Cloud = () => (
  <svg viewBox="0 0 80 36" focusable="false"><path d="M16 36a13 13 0 0 1-1-26 9 9 0 0 1 9-3 18 18 0 0 1 33 5 12 12 0 0 1 7 24z" fill="currentColor" /></svg>
)

/**
 * The learner's character watching time go by: the sun crosses the sky, then the moon, and its eyes follow. All of it
 * is markup and CSS, so it moves before any script arrives, and it only comes up when the wait is long enough to notice.
 */
export default function WaitingScene({ character }: { character: KivoraCharacterId }) {
  return (
    <div className="k-wait" aria-hidden="true">
      <div className="k-wait-sky">
        <span className="k-wait-night"><i /><i /><i /><i /></span>
        <span className="k-wait-wheel">
          <svg className="k-wait-sun" viewBox="0 0 60 60" focusable="false">
            <circle cx="30" cy="30" r="15" fill="#f1cd5c" />
            <path d="M30 4v6M30 50v6M4 30h6M50 30h6M11.6 11.6l4.3 4.3M44.1 44.1l4.3 4.3M48.4 11.6l-4.3 4.3M15.9 44.1l-4.3 4.3" fill="none" stroke="#f1cd5c" strokeWidth="4" strokeLinecap="round" />
          </svg>
          <svg className="k-wait-moon" viewBox="0 0 60 60" focusable="false">
            <path d="M37 9A22 22 0 1 0 51 41 18 18 0 0 1 37 9z" fill="#fbfaf5" />
          </svg>
        </span>
        <span className="k-wait-cloud"><Cloud /></span>
        <span className="k-wait-cloud"><Cloud /></span>
        <span className="k-wait-mate"><CharacterFigure character={character} /></span>
      </div>
      <p className="k-wait-lines">
        {LINES.map((line) => <span key={line.en}><strong lang="en">{line.en}</strong><small>{line.pt}</small></span>)}
      </p>
    </div>
  )
}
