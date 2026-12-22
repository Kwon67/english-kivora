import './blitz-scenes.css'
import { Crown, Medal } from 'lucide-react'

type Entry = { rank: number; name: string; score: number; combo: number; isMe: boolean }

/** The week's first three on a podium: the steps rise third, second, first, and the winner's crown lands last. */
export default function BlitzPodium({ entries }: { entries: Entry[] }) {
  return (
    <ol className="k-podium" aria-label="Pódio da semana">
      {entries.map((entry, index) => {
        const Icon = index === 0 ? Crown : Medal
        return (
          <li key={entry.rank} data-place={index + 1} data-current={entry.isMe || undefined}>
            <Icon className="k-podium-icon" size={index === 0 ? 26 : 20} strokeWidth={1.6} aria-hidden="true" />
            <strong>{entry.name}</strong>
            <span className="k-podium-step"><b>{entry.score}</b><small>Combo {entry.combo}</small></span>
            <span className="sr-only">{['Primeiro', 'Segundo', 'Terceiro'][index]} lugar</span>
          </li>
        )
      })}
    </ol>
  )
}
