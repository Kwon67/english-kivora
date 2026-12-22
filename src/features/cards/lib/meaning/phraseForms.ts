/**
 * Monta, das outras formas gravadas para uma frase, as que mais se parecem com o que a pessoa escreveu.
 *
 * Uma forma gravada é a frase inteira ("Me chamo Ana") ou uma troca de trecho ("escrivaninha>mesa~carteira"), que vale
 * em cima da frase da lição e das inteiras. As trocas se combinam, e listar todas daria milhares de frases: aqui só
 * se faz a troca que aproxima da resposta.
 */
type Swap = { chunk: RegExp; options: string[] }

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

export function readForms(source = ''): { whole: string[]; swaps: Swap[] } {
  const whole: string[] = []
  const swaps: Swap[] = []
  for (const item of source.split('|')) {
    const [chunk, options] = item.split('>')
    if (options) swaps.push({ chunk: new RegExp(`(?<![\\p{L}\\p{N}])${escape(chunk.toLowerCase())}(?![\\p{L}\\p{N}])`, 'u'), options: options.toLowerCase().split('~') })
    else if (item) whole.push(item)
  }
  return { whole, swaps }
}

/** Quantas palavras sobram de um lado e do outro. */
function distance(left: string[], right: string[]): number {
  const rest = [...right]
  let missing = 0
  for (const word of left) {
    const at = rest.indexOf(word)
    if (at < 0) missing += 1
    else rest.splice(at, 1)
  }
  return missing + rest.length
}

export function closestForms(input: string, taught: string[], source: string | undefined, words: (text: string) => string[], limit = 6): string[] {
  const { whole, swaps } = readForms(source)
  const given = words(input)
  const score = (text: string) => distance(given, words(text))

  const fit = (start: string) => {
    let best = { text: start.toLowerCase(), score: score(start) }
    for (let round = 0; round < 6 && best.score > 0; round += 1) {
      let next = best
      for (const { chunk, options } of swaps) {
        if (!chunk.test(best.text)) continue
        for (const option of options) {
          const text = best.text.replace(chunk, () => option)
          const found = score(text)
          if (found < next.score) next = { text, score: found }
        }
      }
      if (next === best) break
      best = next
    }
    return best
  }

  const inputForms = whole.map((text) => ({ text, score: score(text) })).sort((one, two) => one.score - two.score)
  const mixed = swaps.length ? [...taught, ...inputForms.slice(0, 2).map((form) => form.text)].map(fit) : []
  const forms = new Map([...inputForms, ...mixed].sort((one, two) => one.score - two.score).map((form) => [form.text.toLowerCase(), form.text]))
  return [...forms.values()].slice(0, limit)
}
