'use client'

import Display from '@/components/ui/Display'
import AccountAreaNav from '@/features/profile/components/AccountAreaNav'
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { Search } from 'lucide-react'
import { stagger } from '@/lib/stagger'
import '@/features/words/words-scenes.css'

const EXAMPLE = ['Could', 'you', 'give', 'me', 'a', 'hand?']

type Entry = { partOfSpeech?: string; pronunciation?: string; senses?: { definition?: string; example?: string; exampleTranslation?: string | null; translations?: string[] }[] }
type Result = { word: string; lookup: string; entries: Entry[]; dictionaryAvailable: boolean; translation: string | null }

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function optionalText(value: unknown) { return value === undefined || typeof value === 'string' }

function isSense(value: unknown) {
  if (!isRecord(value) || !optionalText(value.definition) || !optionalText(value.example)) return false
  if (value.exampleTranslation !== null && !optionalText(value.exampleTranslation)) return false
  return value.translations === undefined ||
    (Array.isArray(value.translations) && value.translations.every(word => typeof word === 'string'))
}

function isEntry(value: unknown) {
  return isRecord(value) && optionalText(value.partOfSpeech) && optionalText(value.pronunciation) &&
    (value.senses === undefined || (Array.isArray(value.senses) && value.senses.every(isSense)))
}

function isDictionaryResult(value: unknown): value is Result {
  return isRecord(value) && typeof value.word === 'string' && typeof value.lookup === 'string' &&
    typeof value.dictionaryAvailable === 'boolean' && (value.translation === null || typeof value.translation === 'string') &&
    Array.isArray(value.entries) && value.entries.every(isEntry)
}

export default function DictionarySearch() {
  const [query, setQuery] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const request = useRef<AbortController | null>(null)
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => () => request.current?.abort(), [])
  async function search(value: string) {
    const term = value.trim()
    if (!term) return
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setQuery(term); setLoading(true); setError(''); setResult(null)
    const timeout = window.setTimeout(() => {
      if (request.current !== controller || controller.signal.aborted) return
      controller.abort()
      setError('A pesquisa demorou mais que o esperado. Tente novamente.')
      setLoading(false)
    }, 15000)
    try {
      const response = await fetch(`/api/dictionary?q=${encodeURIComponent(term)}`, { signal: controller.signal })
      const data: unknown = await response.json().catch(() => null)
      if (controller.signal.aborted) return
      if (!response.ok || !isDictionaryResult(data)) {
        setError(!response.ok && isRecord(data) && typeof data.error === 'string'
          ? data.error : 'Não foi possível ler o resultado da pesquisa. Tente novamente.')
        return
      }
      setResult(data)
    } catch {
      if (!controller.signal.aborted) setError('Não foi possível pesquisar. Verifique sua conexão e tente novamente.')
    } finally {
      window.clearTimeout(timeout)
      if (request.current === controller) {
        request.current = null
        if (!controller.signal.aborted) setLoading(false)
      }
    }
  }
  function submit(event: FormEvent) { event.preventDefault(); void search(query) }
  const words = result?.word.match(/[\p{L}\p{M}]+(?:['’\-][\p{L}\p{M}]+)*/gu) ?? []
  return (
    <div className="gm gm-dictionary" data-granola="dictionary">
      <header>
        <p className="gm-eyebrow">Dicionário</p>
        <Display>Qual palavra <em>você encontrou?</em></Display>
        <p className="gm-sub">Tradução, definições e exemplos de uso, em inglês e em português. Frases também valem.</p>
      </header>
      <AccountAreaNav activeArea="dictionary" />

      <form className="gm-lookup" onSubmit={submit} role="search" aria-label="Dicionário">
        <label className="gm-label" htmlFor="dictionary-query">Palavra ou expressão em inglês</label>
        <div className="gm-lookup-row">
          <span className="gm-line">
            <input ref={input} id="dictionary-query" value={query} onChange={event => setQuery(event.target.value)}
              placeholder="take a break" maxLength={100} required autoComplete="off" lang="en" />
          </span>
          <button className="g-pill" type="submit" disabled={loading}><Search size={17} aria-hidden="true" />Pesquisar</button>
        </div>
        <p className={loading ? 'gm-note gm-searching' : 'sr-only'} role="status">
          {loading ? 'Pesquisando…' : result ? `Resultados para ${result.word}.` : ''}
        </p>
        {error && <p className="gm-alert" role="alert">{error}</p>}
      </form>

      {!result && (
        <section className="k-scene k-ask" data-tone="sky" data-own-motion aria-labelledby="ask-title">
          <h2 id="ask-title" className="k-scene-title">Ouviu uma frase assim?</h2>
          <p className="k-scene-note">Toque numa palavra para ver o que ela significa.</p>
          <div className="k-ask-line" lang="en">
            {EXAMPLE.map((word, index) => <button key={word} type="button" disabled={loading} style={{ '--i': index } as CSSProperties} onClick={() => void search(word.replace(/[^a-z]/gi, ''))}>{word}</button>)}
          </div>
        </section>
      )}

      {result && (
        <section key={result.word} className="gm-entry" aria-labelledby="dictionary-result" {...stagger({ step: 60, max: 6 })}>
          <h2 id="dictionary-result" className="gm-prompt" lang="en">{result.word}</h2>
          {result.translation ? (
            <div className="gm-translation">
              <p className="gm-prompt-label">Em português · sugestão automática</p>
              <strong lang="pt-BR">{result.translation}</strong>
              <small>O significado pode mudar conforme o contexto.</small>
            </div>
          ) : <p className="gm-note">Tradução automática temporariamente indisponível.</p>}
          {!result.dictionaryAvailable ? <p className="gm-note">Dicionário temporariamente indisponível.</p>
            : !result.entries.length && <p className="gm-note">Não encontramos um verbete para esta pesquisa. Se for uma frase, explore as palavras abaixo.</p>}

          {result.entries.length > 0 && <div className="gm-folds">
            {result.entries.map((entry, index) => (
              <details className="gm-fold" key={`${result.word}-${index}`} open={index === 0}>
                <summary>
                  <span lang={entry.partOfSpeech ? 'en' : 'pt-BR'}>{entry.partOfSpeech || 'Definições'}</span>
                  {entry.pronunciation && <span className="gm-ipa" lang="en">{entry.pronunciation}</span>}
                </summary>
                <ol className="gm-senses" {...stagger({ delay: 260, step: 55, max: 6 })}>
                  {entry.senses?.map((sense, i) => (
                    <li key={i}>
                      <div>
                        {sense.definition && <p className="gm-sense-def" lang="en">{sense.definition}</p>}
                        {Boolean(sense.translations?.length) && <p className="gm-sense-pt"><span>Em português</span> {sense.translations?.join(', ')}</p>}
                        {sense.example && (
                          <blockquote className="gm-sense-example">
                            <p lang="en">“{sense.example}”</p>
                            {sense.exampleTranslation ? <p lang="pt-BR">{sense.exampleTranslation}</p>
                              : <small>Tradução do exemplo indisponível.</small>}
                          </blockquote>
                        )}
                      </div>
                    </li>
                  ))}
                </ol>
              </details>
            ))}
          </div>}

          {words.length > 1 && <div className="gm-phrase-words">
            <p className="gm-prompt-label">Explorar palavras da frase</p>
            <div className="gm-filter-chips" {...stagger({ variant: 'pop', delay: 360, step: 40, max: 10 })}>
              {[...new Set(words)].slice(0, 15).map(word => <button key={word} type="button" lang="en"
                onClick={() => { input.current?.focus(); void search(word) }}>{word}</button>)}
            </div>
          </div>}
          <p className="gm-credit">Tradução automática por <a href="https://mymemory.translated.net/" target="_blank" rel="noreferrer">MyMemory</a> · Dados do <a href={`https://en.wiktionary.org/wiki/${encodeURIComponent(result.lookup.replace(/ /g, '_'))}`} target="_blank" rel="noreferrer">Wiktionary</a> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a> · via <a href="https://freedictionaryapi.com/" target="_blank" rel="noreferrer">FreeDictionaryAPI.com</a></p>
        </section>
      )}
    </div>
  )
}
