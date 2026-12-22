/**
 * O que o corretor carrega à parte: outras formas prontas de cada frase do curso e a lista de palavras que existem
 * (para "casada" no lugar de "cansada" não passar por erro de digitação).
 *
 * Vem num pedaço separado, que o aparelho baixa quando a tela de escrever abre. Se não chegar, a correção
 * continua funcionando sem ele, só que aceitando menos formas.
 */
/** Em português, um `=` na frente quer dizer "só escrita assim": a forma é certa, mas é frouxa demais para comparar por sentido. */
export type PhraseForms = { pt?: string[]; en?: string[] }
export type MeaningData = { phrases: Record<string, PhraseForms>; words: { pt: Set<string>; en: Set<string> } }

let loaded: MeaningData | null = null
let loading: Promise<MeaningData | null> | null = null

export const meaningData = () => loaded

export function loadMeaningData(): Promise<MeaningData | null> {
  loading ??= Promise.all([import('./phraseAlternatives.json'), import('./realWords.json')])
    .then(([phrases, words]) => {
      loaded = {
        phrases: phrases.default as Record<string, PhraseForms>,
        words: { pt: new Set(words.default.pt.split(' ')), en: new Set(words.default.en.split(' ')) },
      }
      return loaded
    })
    .catch(() => {
      loading = null
      return null
    })
  return loading
}

/** A mesma chave que scripts/meaning/build.mjs grava. */
export const phraseKey = (english: string) => english.toLowerCase().replace(/[’‘´`]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim()
