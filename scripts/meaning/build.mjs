#!/usr/bin/env node
/**
 * Monta o que o corretor carrega no aparelho a partir da lista de outras formas (alternatives.txt).
 * A chave é a frase em inglês sem pontuação nem maiúscula, então vale para todo cartão com a mesma frase.
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const here = (path) => fileURLToPath(new URL(path, import.meta.url))
const key = (phrase) => phrase.toLowerCase().replace(/[’‘´`]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()
const list = (value = '') => value.split(' ; ').map((item) => item.trim()).filter(Boolean)

const phrases = {}
for (const line of readFileSync(here('alternatives.txt'), 'utf8').split('\n')) {
  if (!line.trim() || line.startsWith('#')) continue
  const [english, pt, en] = line.split(' | ')
  const entry = (phrases[key(english)] ??= {})
  for (const [field, values] of [['pt', list(pt?.replace(/\s*\|\s*$/, ''))], ['en', list(en?.replace(/\s*\|\s*$/, ''))]]) {
    if (values.length) entry[field] = [...new Set([...(entry[field] ?? []), ...values])]
  }
}
writeFileSync(here('../../src/features/cards/lib/meaning/phraseAlternatives.json'), `${JSON.stringify(phrases)}\n`)
console.log(`${Object.keys(phrases).length} frases, ${Object.values(phrases).reduce((sum, item) => sum + (item.pt?.length ?? 0) + (item.en?.length ?? 0), 0)} outras formas`)
