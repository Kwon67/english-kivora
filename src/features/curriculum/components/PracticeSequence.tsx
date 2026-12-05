import Link from 'next/link'
import { ArrowRight, Check, Download, LockKeyhole, RotateCcw } from 'lucide-react'
import { CEFR_LEVELS, type CefrLevel } from '@/features/cefr/lib/cefrLevels'
import { PRACTICE_UNITS, canStartUnit, nextPracticeUnit, practiceStatus, type PracticeRecords } from '../lib/practicePath'

const statusLabels = {
  not_started: 'Disponível',
  in_progress: 'Em andamento',
  needs_recovery: 'Retomar com apoio',
  ready: 'Pronta para registrar',
  completed: 'Prática registrada',
}

const actionLabels = {
  not_started: 'Abrir prática',
  in_progress: 'Continuar prática',
  needs_recovery: 'Retomar com apoio',
  ready: 'Continuar prática',
  completed: 'Revisitar prática',
}

export default function PracticeSequence({ level, records, ready, onLevelChange, onOpen, onExport }: {
  level: CefrLevel
  records: PracticeRecords
  ready: boolean
  onLevelChange: (level: CefrLevel) => void
  onOpen: (id: string) => void
  onExport: () => void
}) {
  const units = PRACTICE_UNITS.filter(item => item.level === level)
  const next = nextPracticeUnit(level, records)
  const completed = units.filter(item => practiceStatus(item, records[item.lesson.id]) === 'completed').length

  return <>
    <section className="gm-practice-next" aria-labelledby="practice-next-title" aria-busy={!ready}>
      <p className="gm-prompt-label">{next ? 'Próximo passo' : 'Sequência registrada'} · Faixa {level}</p>
      <h2 id="practice-next-title" className="gm-practice-title">{next ? next.lesson.title : <>Você registrou <em>todas as práticas.</em></>}</h2>
      {next && <p className="gm-sub">{next.lesson.preparation}</p>}
      <div className="gm-actions">
        {next && <button type="button" className="g-pill" disabled={!ready} onClick={() => onOpen(next.lesson.id)}>
          Continuar sequência {level}<ArrowRight size={18} aria-hidden="true" />
        </button>}
        <span className="gm-select"><label htmlFor="practice-level">Faixa de prática</label>
          <select id="practice-level" value={level} aria-describedby="practice-level-note" onChange={event => onLevelChange(event.target.value as CefrLevel)}>
            {CEFR_LEVELS.map(item => <option key={item}>{item}</option>)}
          </select>
        </span>
      </div>
      <p id="practice-level-note" className="gm-note">Esta faixa vale apenas para a sequência de prática.</p>
    </section>

    <section aria-labelledby="practice-sequence-title">
      <div className="gm-section-head"><h2 id="practice-sequence-title">Situações da faixa {level}</h2><span className="gm-head-meta">{completed} de {units.length} registradas</span></div>
      <div className="gm-meter" role="progressbar" aria-label={`Práticas registradas na faixa ${level}`} aria-valuenow={ready ? completed : undefined} aria-valuemin={0} aria-valuemax={units.length}>
        <span style={{ transform: `scaleX(${units.length ? completed / units.length : 0})` }} />
      </div>
      {!ready && <p role="status" className="gm-note">Abrindo seu progresso…</p>}
      <ol className="gm-rows gm-rows--flush" role="list">
        {units.map((item, index) => {
          const id = item.lesson.id
          const available = canStartUnit(item, records)
          const status = practiceStatus(item, records[id])
          const current = ready && next?.lesson.id === id
          const Icon = !available ? LockKeyhole : status === 'completed' ? Check : status === 'needs_recovery' ? RotateCcw : ArrowRight
          return (
            <li className="gm-row" data-state={!available ? 'locked' : status === 'completed' ? 'done' : current ? 'current' : undefined} aria-current={current ? 'step' : undefined} key={id}>
              <span className="gm-row-index" aria-hidden="true">{status === 'completed' && available ? <Check size={14} /> : String(index + 1).padStart(2, '0')}</span>
              <div className="gm-row-copy">
                <h3 className="gm-row-title">{item.lesson.title}</h3>
                <p className="gm-row-meta">{ready ? (available ? statusLabels[status] : 'Bloqueada até concluir a prática anterior') : item.lesson.preparation}</p>
              </div>
              <button type="button" className={current ? 'g-pill g-pill--small' : 'gm-row-action'} disabled={!ready || !available} onClick={() => onOpen(id)} aria-label={available ? `${actionLabels[status]}: ${item.lesson.title}` : `${item.lesson.title}: bloqueada`}>
                {available ? actionLabels[status] : 'Bloqueada'} <Icon size={15} aria-hidden="true" />
              </button>
            </li>
          )
        })}
      </ol>
    </section>

    <section aria-labelledby="practice-portfolio-title">
      <div className="gm-section-head"><h2 id="practice-portfolio-title">Seu portfólio</h2></div>
      <p className="gm-today-copy">Reveja suas respostas ou exporte uma cópia para receber feedback.</p>
      <div className="gm-inline-links">
        <Link href="/history" className="gm-link">Ver meu portfólio no histórico<ArrowRight size={14} aria-hidden="true" /></Link>
        <button type="button" className="gm-link" disabled={!ready} onClick={onExport}><Download size={14} aria-hidden="true" />Exportar respostas para revisão</button>
      </div>
      {!next && ready && <p role="status" className="gm-note">Sequência {level} registrada. Retome uma situação em outro dia, com outro interlocutor. O registro da prática é independente da prova e da liberação de nível.</p>}
    </section>
  </>
}
