import './stages-grove.css'
import type { CSSProperties } from 'react'
import { Shoot, ShootPieces } from '@/features/home/components/WeekGrove'

type Stage = { name: string; value: number; joints: number }

/** The phrases in review by how far they have grown: just out of the ground, a young shoot, a tall one. */
export default function RetentionChart({ stages }: { stages: Stage[] }) {
  const total = stages.reduce((sum, stage) => sum + stage.value, 0)
  if (total === 0) return <p className="gm-note">As primeiras revisões aparecem aqui.</p>

  // The ground sits right under the tallest shoot there is, so nothing leaves an empty space above it.
  const plot = Math.max(...stages.map(stage => stage.value > 0 ? stage.joints : 0)) * 21 + 38
  return (
    <>
      <ShootPieces />
      <ul className="ks" style={{ '--ks-plot': `${plot}px` } as CSSProperties} aria-label="Frases por estágio da revisão">
        {stages.map(({ name, value, joints }) => (
          <li key={name} data-empty={value === 0 || undefined}>
            <span className="ks-plot">{value > 0 ? <Shoot joints={joints} /> : <span className="kw-seed" />}</span>
            <strong>{value}</strong>
            <span>{name}</span>
          </li>
        ))}
      </ul>
    </>
  )
}
