import Link from 'next/link'
import type { CSSProperties } from 'react'
import { ArrowRight, Check, Download, LockKeyhole, RotateCcw, Sprout } from 'lucide-react'
import TopicMark from '@/components/ui/TopicMark'
import { topicIcon } from '@/lib/topicIcon'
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

/** The next-step card's own tag: only states that change what the learner does next get one. */
const nextTags: Partial<Record<keyof typeof statusLabels, string>> = {
  in_progress: 'Em andamento',
  needs_recovery: 'Retomar com apoio',
  ready: 'Falta registrar',
}

function registered(level: CefrLevel, records: PracticeRecords) {
  return PRACTICE_UNITS.filter(item => item.level === level && practiceStatus(item, records[item.lesson.id]) === 'completed').length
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
  const completed = registered(level, records)
  const nextIndex = next ? units.findIndex(item => item.lesson.id === next.lesson.id) : -1
  const nextStatus = next ? practiceStatus(next, records[next.lesson.id]) : null
  const nextTag = ready && nextStatus ? nextTags[nextStatus] : undefined
  const levelIndex = Math.max(0, CEFR_LEVELS.indexOf(level))

  return <>
    {/* Band switch: a segmented control. The raised pill slides between bands, each band shows how many it has registered. */}
    <fieldset className="gc-levels" aria-describedby="practice-level-note">
      <legend className="gc-levels-legend">Faixa de prática</legend>
      <div className="gc-levels-track" style={{ '--i': levelIndex, '--n': CEFR_LEVELS.length } as CSSProperties}>
        <span className="gc-levels-thumb" aria-hidden="true" />
        {CEFR_LEVELS.map(item => {
          const done = ready ? registered(item, records) : 0
          return <label key={item} className="gc-level" data-done={ready && done === 3 ? '' : undefined}>
            <input type="radio" name="practice-level" value={item} checked={item === level} onChange={() => onLevelChange(item)} />
            <strong>{item}</strong>
            <small aria-hidden="true">{ready ? `${done}/3` : '·'}</small>
          </label>
        })}
      </div>
      <p id="practice-level-note" className="gm-note">Esta faixa vale apenas para a sequência de prática.</p>
    </fieldset>

    <section className="gc-next gc-practice-next" aria-labelledby="practice-next-title" aria-busy={!ready} key={level}>
      <div className="gc-practice-next-top">
        <span className="gc-next-label">{next ? 'Próximo passo' : 'Sequência registrada'} · Faixa {level}</span>
        {nextTag && <span className="gc-practice-next-tag">{nextTag}</span>}
      </div>
      <h2 id="practice-next-title">{next ? next.lesson.title : <>Você registrou <em>todas as práticas.</em></>}</h2>
      {next && <p className="gc-practice-next-copy">{next.lesson.preparation}</p>}
      <div className="gc-practice-steps" role="img" aria-label={next ? `Situação ${nextIndex + 1} de ${units.length}` : `${units.length} de ${units.length} situações registradas`}>
        <span className="gc-practice-steps-count" aria-hidden="true">{next ? `Situação ${nextIndex + 1} de ${units.length}` : `${units.length} de ${units.length} registradas`}</span>
        <span className="gc-practice-steps-bar" aria-hidden="true">
          {units.map((item, index) => <i key={item.lesson.id} data-state={ready && practiceStatus(item, records[item.lesson.id]) === 'completed' ? 'done' : index === nextIndex ? 'current' : undefined} />)}
        </span>
      </div>
      <div className="gm-actions">
        {next
          ? <button type="button" className="g-pill" disabled={!ready} onClick={() => onOpen(next.lesson.id)}>
              Continuar sequência {level}<ArrowRight size={18} aria-hidden="true" />
            </button>
          : <Link href="/history" className="g-pill">Ver no portfólio<ArrowRight size={18} aria-hidden="true" /></Link>}
      </div>
      <Sprout className="gc-next-leaf" strokeWidth={1} aria-hidden="true" />
    </section>

    <section aria-labelledby="practice-sequence-title">
      <div className="gm-section-head"><h2 id="practice-sequence-title">Situações da faixa {level}</h2><span className="gm-head-meta">{completed} de {units.length} registradas</span></div>
      <div className="gm-meter" role="progressbar" aria-label={`Práticas registradas na faixa ${level}`} aria-valuenow={ready ? completed : undefined} aria-valuemin={0} aria-valuemax={units.length}>
        <span style={{ transform: `scaleX(${units.length ? completed / units.length : 0})` }} />
      </div>
      {!ready && <p role="status" className="gm-note">Abrindo seu progresso…</p>}
      <ol className="gm-rows gm-rows--flush" role="list">
        {units.map(item => {
          const id = item.lesson.id
          const available = canStartUnit(item, records)
          const status = practiceStatus(item, records[id])
          const current = ready && next?.lesson.id === id
          const Icon = !available ? LockKeyhole : status === 'completed' ? Check : status === 'needs_recovery' ? RotateCcw : ArrowRight
          return (
            <li className="gm-row" data-state={!available ? 'locked' : status === 'completed' ? 'done' : current ? 'current' : undefined} aria-current={current ? 'step' : undefined} key={id}>
              <TopicMark icon={status === 'completed' && available ? Check : !available ? LockKeyhole : topicIcon(item.lesson.title)} />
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
