import './today-scenes.css'
import { BookOpen, Check, Flag, Lightbulb, PenLine, RefreshCw } from 'lucide-react'

const ICONS = [Lightbulb, BookOpen, PenLine, RefreshCw, Flag]

/** The five moments of the practice as one line: what is done gets a check, the current one grows, the line follows. */
export default function StepTrack({ steps, step, done = false }: { steps: readonly string[]; step: number; done?: boolean }) {
  return (
    <div className="k-steps" role="progressbar" aria-label="Etapas da prática contextual"
      aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={step + 1}
      aria-valuetext={`Etapa ${step + 1} de ${steps.length}: ${steps[step]}`}>
      <span className="k-steps-line" aria-hidden="true"><i style={{ transform: `scaleX(${step / (steps.length - 1)})` }} /></span>
      {steps.map((label, index) => {
        const state = index < step || (done && index === step) ? 'done' : index === step ? 'current' : 'next'
        const Icon = index < step ? Check : ICONS[index]
        return (
          <span key={label} className="k-step" data-state={state} data-here={index === step || undefined} aria-hidden="true">
            <span className="k-step-dot"><Icon key={index < step ? 'done' : 'icon'} size={18} strokeWidth={1.9} /></span>
            <small>{label}</small>
          </span>
        )
      })}
    </div>
  )
}
