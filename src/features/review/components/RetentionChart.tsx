import './stages-grove.css'
import { Shoot, ShootPieces } from '@/features/home/components/WeekGrove'

type Stage = { name: string; value: number; joints: number }

/** The phrases in review by how far they have grown: just out of the ground, a young shoot, a tall one. */
export default function RetentionChart({ stages }: { stages: Stage[] }) {
  const total = stages.reduce((sum, stage) => sum + stage.value, 0)
  if (total === 0) return <p className="gm-note">As primeiras revisões aparecem aqui.</p>

  return (
    <>
      <ShootPieces />
      <ul className="ks" aria-label="Frases por estágio da revisão">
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
