#!/usr/bin/env node
/**
 * Monta o que o corretor carrega no aparelho a partir das listas de outras formas (phrases/*.txt).
 * A chave é a frase em inglês sem pontuação nem maiúscula, então vale para todo cartão com a mesma frase.
 * Sai repartido em pedaços pequenos: a tela baixa só os das frases da sessão.
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const here = (path) => fileURLToPath(new URL(path, import.meta.url))
const out = here('../../src/features/cards/lib/meaning/phrases/')

// As duas funções abaixo são as mesmas de meaningData.ts.
const SHARDS = 40
const key = (phrase) => phrase.toLowerCase().replace(/[’‘´`]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()
const shardOf = (text) => [...text].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7) % SHARDS

const phrases = {}
for (const file of readdirSync(here('phrases')).sort()) {
  for (const line of readFileSync(here(`phrases/${file}`), 'utf8').split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue
    const [english, ...fields] = line.split('|')
    const entry = (phrases[key(english)] ??= [new Set(), new Set()])
    fields.slice(0, 2).forEach((field, index) => {
      for (const item of field.split(' ; ')) if (item.trim()) entry[index].add(item.trim().replace(' > ', '>').replaceAll(' / ', '~'))
    })
  }
}

const shards = Array.from({ length: SHARDS }, () => ({}))
for (const [phrase, sides] of Object.entries(phrases)) shards[shardOf(phrase)][phrase] = sides.map((side) => [...side].join('|'))
rmSync(out, { recursive: true, force: true })
mkdirSync(out)
shards.forEach((shard, index) => writeFileSync(`${out}${index}.json`, `${JSON.stringify(shard)}\n`))
console.log(`${Object.keys(phrases).length} frases em ${SHARDS} pedaços`)
