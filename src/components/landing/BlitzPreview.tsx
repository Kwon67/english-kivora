'use client'

import Link from 'next/link'
import { useState } from 'react'
import styles from './LandingSpread.module.css'

const answers = ['Entre', 'Sente-se'] as const

export default function BlitzPreview() {
  const [answer, setAnswer] = useState<(typeof answers)[number] | null>(null)

  return (
    <div className={styles.blitzSample}>
      <fieldset>
        <legend>O que significa <span lang="en">“Take a seat”</span>?</legend>
        <div className={styles.blitzOptions}>
          {answers.map(option => (
            <button key={option} type="button" aria-pressed={answer === option} onClick={() => setAnswer(option)}>
              {option}
            </button>
          ))}
        </div>
      </fieldset>
      <p role="status">{answer === 'Sente-se' ? 'Acertou! É um convite para se sentar.' : answer === 'Entre' ? 'Tente de novo. Pense no que você faz com uma cadeira.' : ''}</p>
      {answer === 'Sente-se' && <Link href="/register" className={styles.underlink}>Criar conta para jogar</Link>}
    </div>
  )
}
