'use client'
import Link from 'next/link'
import AudioButton, { AUDIO_STOP_EVENT } from '@/components/ui/AudioButton'
import { lessonLines, practiceVoice, WELCOME_TEXT } from '@/lib/audioRoles'
import { saveContextPractice } from '@/app/context-practice-actions'
import { wordId } from '@/features/words/wordId'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, Pause } from 'lucide-react'
import { CEFR_LEVELS, type CefrLevel } from '@/features/cefr/lib/cefrLevels'
import { COMMUNICATIVE_CURRICULUM, SKILL_LABELS } from '../lib/communicativeCurriculum'
import { emptyTodayDraft, restoreTodayDraft, TODAY_LESSONS, type TodayDraft } from '../lib/todayLesson'
import ShadowingPractice from './ShadowingPractice'
import LocalSpeakingPractice from './LocalSpeakingPractice'
import type { TodayLesson } from '../lib/todayLesson'
import { focusStudyStep } from '../lib/focusStudyStep'

const steps = ['Preparar', 'Compreender', 'Usar', 'Revisar', 'Concluir']

export default function TodaySession({ userId, level, initialDraft = null, persistenceEnabled = false, lesson: suppliedLesson, displayBand, completion, onComplete, eyebrow, notice }: {
  userId: string; level: CefrLevel; initialDraft?: TodayDraft | null; persistenceEnabled?: boolean;
  lesson?: TodayLesson; displayBand?: string; completion?: ReactNode; onComplete?: (draft: TodayDraft) => void;
  eyebrow?: string; notice?: ReactNode;
}) {
  const lesson = suppliedLesson ?? TODAY_LESSONS[level]
  const band = displayBand ?? level
  const storageKey = `kivora-today-v1:${userId}:${lesson.id}`
  const [draft, setDraft] = useState<TodayDraft>(() => initialDraft ?? emptyTodayDraft(lesson.id))
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [saveConflict, setSaveConflict] = useState(false)
  const saveLock = useRef(false)
  const [ready, setReady] = useState(false)
  const [storageFailed, setStorageFailed] = useState(false)
  const [restored, setRestored] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const previousStep = useRef<number | null>(null)

  useEffect(() => {
    try {
      const saved = restoreTodayDraft(localStorage.getItem(storageKey), lesson.id)
      if (saved && (!initialDraft || Date.parse(saved.updatedAt) > Date.parse(initialDraft.updatedAt))) { setDraft(saved); setRestored(true) }
    } catch { setStorageFailed(true) }
    setReady(true)
  }, [storageKey, lesson.id, initialDraft])
  useEffect(() => {
    if (!ready) return
    try { localStorage.setItem(storageKey, JSON.stringify(draft)); setStorageFailed(false) }
    catch { setStorageFailed(true) }
  }, [ready, storageKey, draft])
  useEffect(() => {
    if (!ready) return
    if (heading.current && ((previousStep.current === null && suppliedLesson) || (previousStep.current !== null && previousStep.current !== draft.step))) focusStudyStep(heading.current)
    previousStep.current = draft.step
  }, [draft.step, ready, suppliedLesson])
  function update(patch: Partial<TodayDraft>) { setDraft(current => ({ ...current, ...patch, updatedAt: new Date().toISOString() })) }
  async function complete() {
    if (saveLock.current || !draft.revision.trim()) return
    saveLock.current = true; setSaving(true); setSaveError(''); setSaveConflict(false)
    const attemptId = draft.attemptId ?? wordId()
    update({ attemptId })
    try {
      const result = persistenceEnabled ? await saveContextPractice({ attemptId, level, draft }) : { status: 'local_only' as const }
      if (result.status === 'error') { setSaveError(result.message); setSaveConflict(result.code === 'conflict'); return }
      const completed = { ...draft, attemptId, step: 4, completedAt: new Date().toISOString(), updatedAt: new Date().toISOString(), accountSaved: result.status === 'saved' }
      setDraft(completed); onComplete?.(completed)
    } catch { setSaveError('Não foi possível confirmar o registro na conta. O rascunho foi preservado. Tente novamente.') }
    finally { saveLock.current = false; setSaving(false) }
  }
  const next = () => update({ step: Math.min(4, draft.step + 1) })
  const reviewDate = draft.completedAt ? new Date(Date.parse(draft.completedAt) + 2 * 86400000).toLocaleDateString('pt-BR') : null

  return <div className="gm gm-today" data-testid="today-session" data-granola="today">
    <header>
      <p className="gm-eyebrow">{eyebrow ?? `Hoje · Faixa ${band}`}</p>
      <h1 className="gm-display gm-display--md" id={draft.step === 0 ? 'today-step-heading' : undefined} ref={draft.step === 0 ? heading : undefined} tabIndex={draft.step === 0 ? -1 : undefined}>{lesson.title}</h1>
      {draft.step === 0 && <p className="gm-sub">{lesson.preparation}</p>}
      {notice}
    </header>

    <div className="gm-today-work">
      <div className="gm-session">
        <div className="gm-session-top">
          <span className="gm-session-count">Etapa <strong>{draft.step + 1}</strong> de {steps.length} · {steps[draft.step]}</span>
          <Link href="/home" className="gm-link" aria-disabled={saving} onClick={event => { if (saving) event.preventDefault() }}>
            <Pause size={14} aria-hidden="true" /> Pausar
          </Link>
        </div>
      <div className="gm-steps" role="progressbar" aria-label="Etapas da prática contextual"
        aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={draft.step + 1}
        aria-valuetext={`Etapa ${draft.step + 1} de ${steps.length}: ${steps[draft.step]}`}>
        {steps.map((step, index) => <span key={step} data-reached={index <= draft.step} />)}
      </div>
      </div>
      {draft.step === 0 && (
        <section className="gm-today-step" aria-label="Preparação para a prática">
          {lesson.recall && <p className="gm-today-recall">{lesson.recall}</p>}
          <p className="gm-today-copy">Tente lembrar uma frase útil sem olhar. Se houver revisões pendentes, faça uma rodada breve antes de continuar.</p>
          <div className="gm-actions">
            <button type="button" className="g-pill" disabled={!ready} onClick={next}>
              Começar contexto <ArrowRight size={18} aria-hidden="true" />
            </button>
            <Link className="gm-link" href="/review">Fazer revisão breve</Link>
          </div>
        </section>
      )}

      {draft.step > 0 && <section aria-busy={saving} className="gm-today-step" aria-labelledby="today-step-heading">
        <h2 id="today-step-heading" ref={heading} tabIndex={-1} className="gm-today-h2">{draft.step === 1 ? 'O que você entendeu?' : draft.step === 2 ? <>Agora, use <em>suas palavras.</em></> : draft.step === 3 ? <>Compare e <em>reescreva.</em></> : storageFailed && !draft.accountSaved ? 'Prática concluída' : <>Prática <em>registrada.</em></>}</h2>

        {draft.step === 1 && <>
          <p lang="en" className="gm-today-passage">{lesson.text}</p>
          <div className="gm-today-lines">{lessonLines(lesson.id, lesson.text).map((line, i) => <span key={i} className="gm-today-line">
            {line.speaker && <span>{line.speaker}</span>}
            <AudioButton className="gm-audio" voice={line.voice} fallbackText={line.text} label={line.speaker ? `Ouvir fala ${i + 1} · ${line.speaker}` : 'Ouvir contexto'} />
          </span>)}</div>
          <fieldset disabled={!ready} className="gm-choices">
            <legend>{lesson.question}</legend>
            {lesson.choices.map((choice, index) => <label key={choice} className="gm-choice">
              <input type="radio" name="comprehension" checked={draft.choice === index} onChange={() => update({ choice: index, firstChoice: draft.firstChoice ?? index })} />
              <span className="gm-choice-key" aria-hidden="true">{String.fromCharCode(65 + index)}</span>
              <span>{choice}</span>
            </label>)}
          </fieldset>
          {draft.choice !== null && !lesson.transfer && <div className="gm-today-feedback" role="status" data-tone={draft.choice === lesson.answer ? 'ok' : 'check'}><p>{draft.choice === lesson.answer ? 'Você identificou a ideia.' : 'Vamos conferir o contexto.'}</p><p>{lesson.explanation}</p></div>}
          <div className="gm-actions"><button type="button" className="g-pill" disabled={draft.choice === null || !ready} onClick={next}>Usar o que entendi <ArrowRight size={18} aria-hidden="true" /></button></div>
        </>}

        {draft.step === 2 && <>
          <p className="gm-today-copy">{lesson.prompt}</p>
          <details className="gm-fold" onToggle={event => { if (event.currentTarget.open) update({ hintsUsed: true }) }}><summary>Consultar o contexto</summary><p lang="en" className="gm-today-passage">{lesson.text}</p></details>
          <div className="gm-field-group">
            <label htmlFor="today-response" className="gm-label">Seu texto em inglês</label>
            <textarea id="today-response" lang="en" className="gm-field" rows={6} maxLength={6000} value={draft.response} disabled={!ready} onChange={event => update({ response: event.target.value })} aria-describedby="today-writing-note" />
            <p id="today-writing-note" className="gm-note">Há várias respostas possíveis. A próxima etapa oferece critérios para você revisar; não atribui nota automática ao texto.</p>
          </div>
          <div className="gm-actions"><button type="button" className="g-pill" disabled={!draft.response.trim() || !ready} onClick={next}>Ver critérios e revisar <ArrowRight size={18} aria-hidden="true" /></button></div>
        </>}

        {draft.step === 3 && <>
          {lesson.transfer && <p className="gm-today-copy">{lesson.explanation}</p>}
          <p className="gm-today-copy">Compare sua intenção com o exemplo. Você não precisa copiar as palavras dele.</p>
          <blockquote lang="en" className="gm-today-passage">{lesson.example}</blockquote>
          <div className="gm-today-lines"><AudioButton className="gm-audio" voice={practiceVoice(lesson.id)} fallbackText={lesson.example} label="Ouvir exemplo" /></div>
          <fieldset disabled={saving} className="gm-checks">
            <legend>Na minha resposta…</legend>
            {lesson.criteria.map((criterion, index) => <label key={criterion} className="gm-check">
              <input type="checkbox" checked={draft.checked[index]} onChange={event => update({ checked: draft.checked.map((value, i) => i === index ? event.target.checked : value) })} />
              <span>{criterion}</span>
            </label>)}
          </fieldset>
          <p className="gm-note">{draft.checked.every(Boolean) ? 'Você reconheceu todos os critérios. Reescreva para deixar a mensagem mais clara ou tente outra formulação.' : 'Retome os critérios ainda não marcados. Acrescente a informação que falta e confira se o leitor consegue agir com seu texto.'}</p>
          <details className="gm-fold"><summary>Minha primeira versão</summary><p lang="en" className="gm-today-own">{draft.response}</p></details>
          <div className="gm-field-group">
            <label htmlFor="today-revision" className="gm-label">Sua nova versão</label>
            <textarea id="today-revision" lang="en" className="gm-field" rows={6} maxLength={6000} disabled={saving} value={draft.revision} onChange={event => update({ revision: event.target.value })} />
          </div>
          <div className="gm-actions"><button type="button" className="g-pill" disabled={!draft.revision.trim() || !ready || saving} onClick={() => void complete()}>{saving ? 'Salvando prática…' : 'Concluir esta prática'} <ArrowRight size={18} aria-hidden="true" /></button></div>
        </>}

        {saveError && <p role="alert" className="product-error">{saveError}</p>}
        {saveConflict && <button type="button" className="gm-link" onClick={() => { update({ attemptId: null }); setSaveConflict(false); setSaveError('Nova tentativa preparada. Clique em Concluir esta prática para salvá-la.') }}>Manter esta revisão em uma nova tentativa</button>}

        {draft.step === 4 && <>
          {completion}
          <p className="gm-today-recall">{draft.accountSaved ? 'Registro salvo na sua conta.' : storageFailed ? 'Prática concluída, mas o navegador não conseguiu salvar. Copie sua versão antes de sair.' : 'Registro salvo somente neste navegador.'}</p>
          <p className="gm-today-copy">Você leu um contexto, escreveu e revisou uma resposta. Os critérios marcados são uma autoavaliação; não comprovam domínio do nível {level}.</p>
          <p className="gm-today-copy">Retome esta situação em {reviewDate} e tente responder sem consultar sua primeira versão. Esta sugestão não cria notificação.</p>
          <details className="gm-fold"><summary>Ver minha versão revisada</summary><p lang="en" className="gm-today-own">{draft.revision}</p></details>
          <div className="gm-actions">
            <Link className={completion ? 'gm-link' : 'g-pill'} href="/tutor">Abrir o tutor <ArrowRight size={completion ? 14 : 18} aria-hidden="true" /></Link>
            <button type="button" className="gm-link" onClick={() => update({ step: 0, completedAt: null, attemptId: null, accountSaved: false, choice: null, response: '', revision: '', firstChoice: null, hintsUsed: false, spoken: false, checked: [false, false, false] })}>Praticar novamente</button>
          </div>
          <p className="gm-note">Copie sua versão se quiser usá-la na conversa. O tutor segue a disponibilidade do seu plano.</p>
        </>}
      </section>}

      {draft.step > 0 && draft.step < 4 && <button type="button" className="gm-back gm-today-back" disabled={saving} onClick={() => update({ step: draft.step - 1, hintsUsed: draft.hintsUsed || Boolean(lesson.transfer && draft.step >= 2) })}>Voltar à etapa anterior</button>}
      <p className="gm-today-save" role="status">{!ready ? 'Abrindo sua prática…' : storageFailed ? 'Este navegador não conseguiu guardar o rascunho. Copie seu texto antes de sair.' : restored ? 'Rascunho retomado. Alterações ficam neste navegador.' : 'Rascunho salvo somente neste navegador.'}</p>
    </div>

    <div className="gm-folds">
      {draft.step === 0 && <details className="gm-fold" onToggle={e=>{ if (!e.currentTarget.open) window.dispatchEvent(new Event(AUDIO_STOP_EVENT)) }}>
        <summary>Praticar a escuta com três vozes</summary><p lang="en">{WELCOME_TEXT}</p>
        <div className="gm-today-lines">{(['siren','lauren','jarnathan'] as const).map(voice => <span key={voice} className="gm-today-line">
          <span className="capitalize">{voice}</span> <AudioButton className="gm-audio" fallbackText={WELCOME_TEXT} voice={voice} label={`Ouvir ${voice}`} />
        </span>)}</div>
      </details>}
      {(draft.step === 2 || draft.step === 3) && lesson.speakingPrompt && <LocalSpeakingPractice disabled={saving} prompt={lesson.speakingPrompt} practiced={draft.spoken} onPracticed={spoken => update({ spoken })} />}
      {draft.step >= (lesson.transfer ? 3 : 2) && <ShadowingPractice voiceName={practiceVoice(lesson.id)} text={lesson.shadowing} />}
      {draft.step === 4 && <section className="gm-today-evidence" aria-label="Evidências desta tentativa"><p>Compreensão: {draft.firstChoice === null ? 'primeira resposta não registrada' : draft.firstChoice === lesson.answer ? 'primeira escolha correta' : 'primeira escolha precisou de revisão'}. {draft.hintsUsed ? 'Você consultou apoio durante a produção.' : 'Nenhuma consulta de apoio foi registrada durante a produção.'}</p><p>Escrita e fala: critérios informados por você, sem avaliação externa.{draft.spoken ? ' Você informou que praticou em voz alta.' : ' Não há relato de prática oral nesta tentativa.'}</p></section>}
      <details className="gm-fold"><summary>Objetivos e evidências desta faixa</summary><p>Esta matriz inicial orienta tarefas. Uma única sessão não cobre todas as habilidades nem certifica CEFR. Interação real exige resposta de outra pessoa; escrever uma mensagem é apenas preparação.</p><dl className="gm-defs">{COMMUNICATIVE_CURRICULUM.filter(objective => objective.level === level).map(objective => <div key={objective.id}><dt>{SKILL_LABELS[objective.skill]}</dt><dd>{objective.goal}<small>Critérios: {objective.criteria.join(' ')}</small></dd></div>)}</dl><Link href="/courses" className="gm-link">Ver progresso da trilha</Link></details>
      <details className="gm-fold"><summary>Ajustar faixa de prática</summary><p>Escolher outra faixa muda a tarefa, não seu nível estimado.</p><div className="gm-bands">{CEFR_LEVELS.map(item => <Link key={item} aria-current={item === level ? 'page' : undefined} href={`/today?level=${item}`}>{item}</Link>)}</div></details>
    </div>
    <nav className="gm-foot" aria-label="Próximos passos">
      <Link href="/practice-path" className="gm-link">Continuar por competências <ArrowRight size={14} aria-hidden="true" /></Link>
      <Link href="/review" className="gm-link">Revisão</Link>
    </nav>
  </div>
}
