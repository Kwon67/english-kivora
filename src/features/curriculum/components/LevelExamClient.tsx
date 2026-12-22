'use client'

import ScoreScene from '@/components/scenes/ScoreScene'
import LessonSong from '@/components/song/LessonSong'
import { examSong } from '@/lib/sound/song'
import Display from '@/components/ui/Display'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { ArrowLeft, ArrowRight, Check, Ear, ListChecks, Loader2, PenLine, Trophy, X } from 'lucide-react'
import TopicMark from '@/components/ui/TopicMark'
import { topicIcon } from '@/lib/topicIcon'
import {
  type SubmitExamResult,
} from '@/app/curriculum-actions'
const startLevelExamAction = async (_: any): Promise<any> => ({ success: true, attemptId: 'x', questions: [{ id: 'q1', kind: 'en_pt', prompt: 'Could you say that again, please?', options: ['Você pode repetir, por favor?', 'Onde fica o banheiro?', 'Eu gostaria de um café.', 'Que horas são?'] }, { id: 'q2', kind: 'listening', prompt: '', options: ['I need a taxi.', 'I need a towel.', 'I need a ticket.', 'I need a table.'] }, { id: 'q3', kind: 'typing', prompt: 'Pode me trazer a conta, por favor?' }] })
const submitLevelExamAction = async (_: any, a: any): Promise<any> => { const passed = (a.q3 ?? '').length > 6; return { success: true, passed, score: passed ? 27 : 17, total: 30, nextLevel: 'A2', weakPacks: passed ? [] : [{ id: '1', name: 'No restaurante' }, { id: '2', name: 'Minha rotina' }], review: [{ id: 'q1', prompt: 'Could you say that again, please?', given: 'Onde fica o banheiro?', answer: 'Você pode repetir, por favor?', correct: false }, { id: 'q3', prompt: 'Pode me trazer a conta, por favor?', given: null, answer: 'Can I have the bill, please?', correct: false }, { id: 'q2', prompt: 'I need a towel.', given: 'I need a towel.', answer: 'I need a towel.', correct: true }] } }

import type { LearnerCefrLevel } from '@/features/cefr/lib/cefrLevels'
import type { PublicExamQuestion } from '@/features/curriculum/lib/levelExam'
import AudioButton from '@/components/ui/AudioButton'
import { navBackTransitionTypes } from '@/lib/navigationTransitions'
import { stagger } from '@/lib/stagger'
import { placeAtStart } from '@/lib/placeAtStart'

type LevelExamClientProps = {
  level: LearnerCefrLevel
  levelLabel: string
  nextLevel: LearnerCefrLevel | null
  totalPacks: number
  donePacks: number
  questionCount: number
  passMark: number
  cooldownMinutes: number
  passedResult: { score: number; total: number } | null
}

type Phase =
  | { name: 'intro' }
  | { name: 'running'; attemptId: string; questions: PublicExamQuestion[]; index: number }
  | { name: 'result'; result: Extract<SubmitExamResult, { success: true }> }

const KIND_LABEL: Record<PublicExamQuestion['kind'], string> = {
  en_pt: 'O que significa?',
  pt_en: 'Como se diz em inglês?',
  listening: 'Ouça e escolha o que você ouviu',
  typing: 'Escreva em inglês',
}

const OPTION_KEYS = ['A', 'B', 'C', 'D', 'E', 'F']

function BackToPath() {
  return (
    <Link href="/courses#trilha" transitionTypes={navBackTransitionTypes} className="gm-back">
      <ArrowLeft size={16} aria-hidden="true" />
      Trilha
    </Link>
  )
}

export default function LevelExamClient(props: LevelExamClientProps) {
  const router = useRouter()
  const [phase, setPhase] = useState<Phase>({ name: 'intro' })
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [isPending, startTransition] = useTransition()
  const [error, setError] = useState('')
  const questionHeading = useRef<HTMLHeadingElement>(null)
  const resultHeading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    if (phase.name === 'running' && phase.questions[phase.index]?.kind !== 'typing') {
      questionHeading.current?.focus({ preventScroll: true })
    }
    if (phase.name === 'running') placeAtStart(document.querySelector('.gm-quiz'))
    if (phase.name === 'result') resultHeading.current?.focus()
  }, [phase])

  function start() {
    setError('')
    startTransition(async () => {
      const result = await startLevelExamAction(props.level)
      if (!result.success) {
        setError(result.error)
        return
      }
      setAnswers({})
      setPhase({ name: 'running', attemptId: result.attemptId, questions: result.questions, index: 0 })
    })
  }

  function submit(attemptId: string, finalAnswers: Record<string, string>) {
    setError('')
    startTransition(async () => {
      const result = await submitLevelExamAction(attemptId, finalAnswers)
      if (!result.success) {
        setError(result.error)
        return
      }
      setPhase({ name: 'result', result })
      window.scrollTo({ top: 0, behavior: 'instant' })
      router.refresh()
    })
  }

  const running = phase.name === 'running' ? phase : null
  const question = running ? running.questions[running.index] : null
  const current = question ? answers[question.id] ?? '' : ''
  const isLast = running ? running.index === running.questions.length - 1 : false

  function next() {
    if (!running || !question || !current.trim() || isPending) return
    if (isLast) {
      submit(running.attemptId, answers)
      return
    }
    setPhase({ ...running, index: running.index + 1 })
  }

  // A–D (or 1–4) picks an option and Enter confirms. Typing questions keep the keyboard for the answer.
  const nextRef = useRef(next)
  useEffect(() => {
    nextRef.current = next
  })
  useEffect(() => {
    if (!question || question.kind === 'typing' || !question.options) return
    const options = question.options
    const questionId = question.id
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey || event.repeat) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input[type="text"], textarea')) return
      const key = event.key.toUpperCase()
      const index = /^[1-9]$/.test(key) ? Number(key) - 1 : OPTION_KEYS.indexOf(key)
      if (index >= 0 && index < options.length) {
        event.preventDefault()
        setAnswers((previous) => ({ ...previous, [questionId]: options[index] }))
        return
      }
      if (event.key === 'Enter' && !target?.closest('button, a')) {
        event.preventDefault()
        nextRef.current()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [question])

  if (phase.name === 'result') {
    return <ExamResult {...props} result={phase.result} headingRef={resultHeading} />
  }

  if (props.passedResult) {
    return <PassedSummary {...props} passedResult={props.passedResult} />
  }

  if (!running || !question) {
    return <ExamIntro {...props} onStart={start} starting={isPending} error={error} />
  }

  const total = running.questions.length
  const answered = running.index + (current.trim() ? 1 : 0)

  return (
    <div className="gm gm-quiz" data-granola="exam" data-study-focus="" aria-busy={isPending}>
      <header className="gm-quiz-top">
        <p className="gm-eyebrow">Prova final · {props.level}</p>
        <p className="gm-quiz-count">
          <span className="sr-only">Questão {running.index + 1} de {total}</span>
          <span aria-hidden="true"><strong>{running.index + 1}</strong> de {total}</span>
        </p>
        <div
          className="gm-quiz-track"
          role="progressbar"
          aria-label="Progresso da prova"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={running.index}
        >
          <span style={{ transform: `scaleX(${answered / total})` }} />
        </div>
      </header>

      <section key={question.id} className="gm-quiz-body" aria-labelledby="exam-question">
        {question.kind === 'listening' ? (
          <>
            <h2 id="exam-question" ref={questionHeading} tabIndex={-1} className="gm-quiz-prompt gm-quiz-prompt--ask">
              {KIND_LABEL.listening}
            </h2>
            <div className="gm-quiz-listen">
              <span className="gm-audio">
                <AudioButton
                  url={`/api/exam-audio/${running.attemptId}/${question.id}`}
                  autoPlay
                  variant="game"
                />
              </span>
              <span className="gm-quiz-hint">Toque para ouvir de novo</span>
            </div>
          </>
        ) : (
          <>
            <p className="gm-quiz-kind">{KIND_LABEL[question.kind]}</p>
            <div className="gm-quiz-prompt-row">
              <h2
                id="exam-question"
                ref={questionHeading}
                tabIndex={-1}
                className="gm-quiz-prompt"
                lang={question.kind === 'en_pt' ? 'en' : 'pt-BR'}
              >
                {question.prompt}
              </h2>
              {question.kind === 'en_pt' ? (
                <span className="gm-audio">
                  <AudioButton fallbackText={question.prompt} />
                </span>
              ) : null}
            </div>
          </>
        )}

        {question.kind === 'typing' ? (
          <div className="gm-field-group">
            <label htmlFor="exam-answer" className="gm-label">Sua resposta em inglês</label>
            <input
              id="exam-answer"
              disabled={isPending}
              type="text"
              autoFocus
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              enterKeyHint="done"
              value={current}
              onChange={(event) => setAnswers({ ...answers, [question.id]: event.target.value })}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) next()
              }}
              placeholder="Digite a frase em inglês"
              className="gm-field gm-quiz-input"
              lang="en"
            />
          </div>
        ) : (
          <fieldset className="gm-choices gm-quiz-choices" disabled={isPending} {...stagger({ delay: 80, step: 55 })}>
            <legend className="sr-only">Alternativas</legend>
            {question.options?.map((option, index) => (
              <label key={option} className="gm-choice">
                <input
                  type="radio"
                  name={`exam-${question.id}`}
                  checked={current === option}
                  onChange={() => setAnswers({ ...answers, [question.id]: option })}
                />
                <span className="gm-choice-key" aria-hidden="true">{OPTION_KEYS[index] ?? index + 1}</span>
                <span lang={question.kind === 'en_pt' ? 'pt-BR' : 'en'}>{option}</span>
              </label>
            ))}
          </fieldset>
        )}
      </section>

      {error ? <p className="gm-alert" role="alert">{error}</p> : null}

      <div className="gm-actions gm-quiz-actions">
        <button
          type="button"
          onClick={next}
          disabled={!current.trim() || isPending}
          className="g-pill"
        >
          {isPending ? <Loader2 aria-hidden="true" size={17} className="animate-spin motion-reduce:animate-none" /> : null}
          {isPending ? 'Entregando prova…' : isLast ? 'Entregar prova' : 'Confirmar'}
          {!isPending ? <ArrowRight size={17} aria-hidden="true" /> : null}
        </button>
        <Link href="/courses#trilha" transitionTypes={navBackTransitionTypes} className="gm-link">
          Sair e continuar depois
        </Link>
      </div>
      {question.kind !== 'typing' ? (
        <p className="gm-quiz-keys" aria-hidden="true">
          <kbd>A</kbd> a <kbd>{OPTION_KEYS[(question.options?.length ?? 4) - 1]}</kbd> escolhe, <kbd>Enter</kbd> confirma
        </p>
      ) : null}
    </div>
  )
}

function ExamIntro({
  level,
  levelLabel,
  nextLevel,
  totalPacks,
  donePacks,
  questionCount,
  passMark,
  cooldownMinutes,
  onStart,
  starting,
  error,
}: LevelExamClientProps & { onStart: () => void; starting: boolean; error: string }) {
  const ready = totalPacks > 0 && donePacks >= totalPacks
  const passPercent = Math.round((passMark / questionCount) * 100)

  const steps = [
    { title: `${questionCount} questões`, meta: `Uma amostra das lições do ${level}.`, icon: ListChecks },
    { title: 'Leitura, escuta e escolha', meta: 'Você lê, ouve e escolhe a frase certa. A correção aparece só no final.', icon: Ear },
    { title: 'Algumas pedem escrita', meta: 'Nessas, você escreve a frase em inglês.', icon: PenLine },
    {
      title: `${passMark} acertos para passar`,
      meta: `${passPercent}% no total e pelo menos 60% em cada formato${nextLevel ? `. Aprovando, o ${nextLevel} é liberado.` : '.'}`,
      icon: Trophy,
    },
  ]

  return (
    <div className="gm gm-exam-page" data-granola="exam">
      <BackToPath />
      <header>
        <p className="gm-eyebrow">{ready ? 'Prova final' : 'Avanço de nível'} · {levelLabel}</p>
        <Display className="gm-display--md">Prova final do <em>{level}.</em></Display>
        <p className="gm-sub">
          {ready
            ? `Você concluiu as ${totalPacks} lições do ${level}. Agora é conferir o que ficou.`
            : `Você concluiu ${donePacks} de ${totalPacks} lições do ${level}. A aprovação conclui esta etapa da trilha.`}
        </p>
        {error ? <p className="gm-alert" role="alert">{error}</p> : null}
        <div className="gm-actions">
          <button
            type="button"
            onClick={onStart}
            disabled={starting || cooldownMinutes > 0}
            className="g-pill"
          >
            {starting ? <Loader2 aria-hidden="true" size={17} className="animate-spin motion-reduce:animate-none" /> : null}
            {cooldownMinutes > 0 ? `Disponível em ${cooldownMinutes} min` : starting ? 'Abrindo prova…' : 'Começar prova'}
            {!starting && cooldownMinutes <= 0 ? <ArrowRight size={17} aria-hidden="true" /> : null}
          </button>
          <Link href="/courses#trilha" transitionTypes={navBackTransitionTypes} className="gm-link">
            Voltar para a trilha
          </Link>
        </div>
      </header>

      <dl className="gm-stats" aria-label="Resumo da prova">
        <div><dt>Questões</dt><dd>{questionCount}</dd></div>
        <div><dt>Para passar</dt><dd>{passMark}<small>acertos</small></dd></div>
        <div><dt>Lições do {level}</dt><dd>{donePacks}<small>de {totalPacks}</small></dd></div>
      </dl>

      <section aria-labelledby="exam-how">
        <div className="gm-section-head">
          <h2 id="exam-how">Como <em>funciona.</em></h2>
        </div>
        <ol className="gm-rows">
          {steps.map(step => (
            <li key={step.title} className="gm-row gm-row--static">
              <TopicMark icon={step.icon} />
              <span className="gm-row-copy">
                <span className="gm-row-title">{step.title}</span>
                <span className="gm-row-meta">{step.meta}</span>
              </span>
              <span />
            </li>
          ))}
        </ol>
      </section>

      <details className="gm-fold">
        <summary>Antes de começar</summary>
        <div className="gm-fold-body">
          <p>
            Este checkpoint avalia uma amostra de frases. Não certifica CEFR nem avalia interação espontânea ou mediação. Se sair antes
            de entregar, você pode reabrir a mesma prova por até 1h30. As respostas ainda não entregues ficam nesta tela. Se não passar,
            dá para tentar de novo depois de uma pausa curta para revisar.
          </p>
        </div>
      </details>
    </div>
  )
}

function ExamResult({
  level,
  questionCount,
  passMark,
  result,
  headingRef,
}: LevelExamClientProps & { result: Extract<SubmitExamResult, { success: true }>; headingRef: React.Ref<HTMLHeadingElement> }) {
  const percent = Math.round((result.score / result.total) * 100)
  const passPercent = Math.round((passMark / questionCount) * 100)
  const mistakes = result.review.filter((item) => !item.correct)
  const song = useMemo(() => examSong(result.review.map((item) => item.correct)), [result.review])

  return (
    <div className="gm gm-exam-page gm-exam-result" data-granola="exam" data-passed={result.passed}>
      <LessonSong steps={song} ending={result.passed ? 'signature' : 'rest'} />
      <header>
        <p className="gm-eyebrow">Resultado da prova · {level}</p>
        <Display className="gm-display--md" ref={headingRef} tabIndex={-1}>
          {result.passed ? <>Aprovado no <em>{level}.</em></> : <>Ainda não <em>foi desta vez.</em></>}
        </Display>
        <p className="gm-sub">
          {result.passed
            ? result.nextLevel
              ? `O ${result.nextLevel} está liberado. Sua trilha já começa nele.`
              : 'Você concluiu o último nível do currículo.'
            : `Para passar são ${passMark} acertos de ${questionCount} e pelo menos 60% em cada formato, incluindo escuta e escrita. Revise os assuntos abaixo e tente de novo em 30 minutos.`}
        </p>
      </header>

      <ScoreScene
        value={percent}
        title={result.passed ? 'Passou' : 'Seu resultado'}
        note={`Para passar: ${passPercent}% no total e 60% em cada formato.`}
        mark={passPercent}
        celebrate={result.passed}
        facts={[
          { label: 'Acertos', value: `${result.score} de ${result.total}` },
          { label: 'Erros', value: mistakes.length },
        ]}
      />

      {!result.passed && result.weakPacks.length > 0 ? (
        <section aria-labelledby="exam-weak">
          <div className="gm-section-head">
            <h2 id="exam-weak">Revise <em>estes assuntos.</em></h2>
          </div>
          <ol className="gm-rows">
            {result.weakPacks.map(pack => (
              <li key={pack.id} className="gm-row gm-row--static">
                <TopicMark icon={topicIcon(pack.name)} />
                <span className="gm-row-copy"><span className="gm-row-title">{pack.name}</span></span>
                <span />
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      {mistakes.length > 0 ? (
        <details className="gm-fold">
          <summary>Ver {mistakes.length} {mistakes.length === 1 ? 'erro' : 'erros'} com a resposta certa</summary>
          <ul className="gm-fold-body gm-exam-mistakes">
            {mistakes.map((item) => (
              <li key={item.id}>
                <p className="gm-exam-mistake-prompt">{item.prompt}</p>
                <p className="gm-exam-mistake-given">
                  <X aria-hidden="true" size={14} />
                  <span><span className="sr-only">Sua resposta: </span>{item.given ?? 'Sem resposta'}</span>
                </p>
                <p className="gm-exam-mistake-answer">
                  <Check aria-hidden="true" size={14} />
                  <span><span className="sr-only">Resposta correta: </span>{item.answer}</span>
                </p>
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      <div className="gm-actions">
        <Link href="/courses#trilha" transitionTypes={navBackTransitionTypes} className="g-pill">
          {result.passed ? 'Ir para a trilha' : 'Voltar e revisar'}
          <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </div>
    </div>
  )
}

function PassedSummary({
  level,
  levelLabel,
  passedResult,
}: LevelExamClientProps & { passedResult: { score: number; total: number } }) {
  const percent = Math.round((passedResult.score / passedResult.total) * 100)
  return (
    <div className="gm gm-exam-page" data-granola="exam">
      <BackToPath />
      <header>
        <p className="gm-eyebrow">Prova final · {levelLabel}</p>
        <Display className="gm-display--md">{level} <em>aprovado.</em></Display>
        <p className="gm-sub">Você passou nesta prova com {passedResult.score} de {passedResult.total} acertos.</p>
        <div className="gm-actions">
          <Link href="/courses#trilha" transitionTypes={navBackTransitionTypes} className="g-pill">
            Voltar para a trilha
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
        </div>
      </header>
      <ScoreScene value={percent} title="Seu resultado" note={`${level} concluído na sua trilha.`} facts={[{ label: 'Acertos', value: `${passedResult.score} de ${passedResult.total}` }]} />
    </div>
  )
}
