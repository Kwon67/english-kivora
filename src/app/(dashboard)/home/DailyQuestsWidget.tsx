import { Check } from 'lucide-react'

interface Quest {
  id: string
  quest_type: string
  target: number
  progress: number
  status: string
}

const QUEST_LABEL: Record<string, string> = {
  any_session: 'Completar qualquer lição',
  listening_game: 'Praticar no modo Escuta',
  speaking_game: 'Praticar no modo Fala',
  perfect_accuracy: 'Conseguir precisão perfeita',
  blitz_session: 'Jogar uma partida de Blitz',
  blitz_combo: 'Atingir combo no Blitz',
}

export default function DailyQuestsWidget({ quests }: { quests: Quest[] }) {
  if (quests.length === 0) return null
  const done = quests.filter(quest => quest.status === 'completed').length

  return (
    <section aria-labelledby="daily-quests-title">
      <div className="gm-section-head"><h2 id="daily-quests-title">Missões de hoje</h2><span className="gm-head-meta">{done} de {quests.length}</span></div>
      <ol className="gm-rows">
        {quests.map((quest, index) => {
          const label = QUEST_LABEL[quest.quest_type] || quest.quest_type.replace('_', ' ')
          const isCompleted = quest.status === 'completed'
          const ratio = quest.target > 0 ? Math.min(1, quest.progress / quest.target) : 0
          return (
            <li key={quest.id} className="gm-row" data-state={isCompleted ? 'done' : 'open'}>
              <span className="gm-row-index" aria-hidden="true">{isCompleted ? <Check size={14} /> : String(index + 1).padStart(2, '0')}</span>
              <span>
                <span className="gm-row-title">{label}</span>
                <span className="gm-meter gm-row-meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ratio * 100)}><span style={{ transform: `scaleX(${ratio})` }} /></span>
              </span>
              <span className="gm-row-end">{isCompleted ? <span className="sr-only">Missão concluída. </span> : null}{quest.progress} / {quest.target}</span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
