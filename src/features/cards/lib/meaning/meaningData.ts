/**
 * O que o corretor carrega à parte: outras formas prontas das frases do curso e a lista de palavras que existem
 * (para "casada" no lugar de "cansada" não passar por erro de digitação).
 *
 * As formas vêm repartidas em pedaços de uns 5 KB, e o aparelho baixa só os das frases da sessão. Se não chegarem,
 * a correção continua funcionando sem elas, só que aceitando menos formas.
 */
export type MeaningData = {
  /** Frase em inglês → [outras formas em português, outras formas em inglês], como scripts/meaning/build.mjs grava. */
  phrases: Record<string, string[]>
  words: { pt: Set<string>; en: Set<string> } | null
}

const SHARDS = 40
/** As duas funções abaixo são as mesmas de scripts/meaning/build.mjs. */
export const phraseKey = (english: string) => english.toLowerCase().replace(/[’‘´`]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()
const shardOf = (key: string) => [...key].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7) % SHARDS

const loaded: MeaningData = { phrases: {}, words: null }
const loading = new Map<string, Promise<void>>()

export const meaningData = () => loaded

function once(name: string, load: () => Promise<void>): Promise<void> {
  const running = loading.get(name)
  if (running) return running
  const started = load().catch(() => { loading.delete(name) })
  loading.set(name, started)
  return started
}

/** Sem frases, carrega o curso inteiro (só faz sentido no servidor e nos testes). */
export async function loadMeaningData(english?: string[]): Promise<MeaningData> {
  const shards = english ? new Set(english.map((phrase) => shardOf(phraseKey(phrase)))) : Array.from({ length: SHARDS }, (_, index) => index)
  await Promise.all([
    once('words', async () => {
      const { default: words } = await import('./realWords.json')
      loaded.words = { pt: new Set(words.pt.split(' ')), en: new Set(words.en.split(' ')) }
    }),
    ...[...shards].map((shard) => once(String(shard), async () => {
      const { default: phrases } = await import(`./phrases/${shard}.json`) as { default: Record<string, string[]> }
      Object.assign(loaded.phrases, phrases)
    })),
  ])
  return loaded
}
