interface SkillData {
  subject: string
  A: number
  total: number
}

export default function RadarSkillsChart({ data }: { data: SkillData[] }) {
  const measured = data.filter((item) => item.total > 0)
  if (!measured.length) return <p className="gm-note">Conclua uma prática com respostas avaliadas para ver os resultados aqui.</p>

  return (
    <ul className="gm-skill-bars" aria-label="Precisão por tipo de prática">
      {measured.map(({ subject, A, total }) => (
        <li key={subject}>
          <div>
            <span>{subject} <small>{total} {total === 1 ? 'resposta' : 'respostas'}</small></span>
            <strong>{A}%</strong>
          </div>
          <div className="gm-skill-track" aria-hidden="true"><div className="gm-skill-fill" style={{ transform: `scaleX(${A / 100})` }} /></div>
        </li>
      ))}
    </ul>
  )
}
