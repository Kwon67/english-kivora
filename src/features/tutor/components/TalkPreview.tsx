'use client'

import './talk.css'
import { useState } from 'react'
import { Briefcase, Coffee, Lightbulb, Plane } from 'lucide-react'
import { getTutorScenario } from '@/features/tutor/lib/scenarios'

/** Opening lines come from the real scenarios; the student's line and the tip show what an answer and its correction look like. */
const EXAMPLES = [
  { id: 'coffee-shop', label: 'Cafeteria', icon: Coffee, reply: 'Hi! I want a coffee with milk, please.', tip: 'Para pedir com mais gentileza, use “I’d like a coffee”.' },
  { id: 'airport', label: 'Aeroporto', icon: Plane, reply: 'Here it is. I have one bag to check.', tip: '“To check a bag” é despachar a mala. Você usou certinho.' },
  { id: 'job-interview', label: 'Entrevista', icon: Briefcase, reply: 'I work with design since 2020.', tip: 'Para algo que continua até hoje: “I’ve worked with design since 2020”.' },
] as const

/** A short look at how a conversation goes: the tutor speaks, you answer, a tip follows. Plays once per situation picked. */
export default function TalkPreview() {
  const [picked, setPicked] = useState(0)
  return (
    <section className="k-scene k-talk" data-tone="sky" data-own-motion aria-labelledby="talk-title">
      <h2 id="talk-title" className="k-scene-title">Como a conversa acontece</h2>
      <p className="k-scene-note">Ele puxa o assunto, você responde e a dica vem na hora.</p>
      <div className="k-talk-tabs" role="group" aria-label="Exemplos de conversa">
        {EXAMPLES.map((example, index) => <button key={example.id} type="button" aria-pressed={picked === index} onClick={() => setPicked(index)}><example.icon size={16} strokeWidth={1.8} aria-hidden="true" />{example.label}</button>)}
      </div>
      <div className="k-talk-stage">
        {EXAMPLES.map((example, index) => {
          const active = picked === index
          return (
            <div key={active ? `${example.id}-on` : example.id} className="k-talk-thread" data-active={active || undefined} aria-hidden={!active || undefined}>
              <p className="k-talk-line" lang="en">{getTutorScenario(example.id)?.initialMessage}</p>
              <p className="k-talk-line" data-you lang="en">{example.reply}</p>
              <p className="k-talk-tip"><Lightbulb size={17} strokeWidth={1.8} aria-hidden="true" /><span>{example.tip}</span></p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
