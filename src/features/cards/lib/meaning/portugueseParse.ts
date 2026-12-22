import type { EnglishClues, Person } from './english'
import { synonymGroups, type SynonymGroup } from './portugueseSynonyms'
import { readVerb, type VerbReading } from './portugueseVerbs'

/**
 * Lê uma frase em português e separa o que decide o sentido (verbo com tempo e pessoa, quem faz, quem recebe,
 * negação, posse, quantidade) do que é só jeito de falar (artigo, ordem do pronome, lugar do "hoje").
 *
 * "Prazer em te conhecer" e "Prazer em conhecer você" saem daqui iguais: prazer · conhecer · (quem recebe: você).
 */

export type Item = {
  /** Só nos advérbios: o verbo a que ele se prende, para "hoje" e "amanhã" não trocarem de frase. */
  host?: string
  text: string
  verbs: VerbReading[]
  /** Grupo de sinônimos (índice em synonymGroups) quando a palavra veio de uma expressão. */
  group?: number
  prep?: string
  conj?: string
  owner?: Person
  demonstrative?: 'este' | 'aquele'
  negated?: boolean
  subject?: Person
  progressive?: boolean
  /** Verbo principal de uma locução ("vou ligar"): o tempo e a pessoa vêm do auxiliar. */
  chained?: boolean
}

export type ObjectPerson = Person | 'lo' | 'la'

export type Reading = {
  items: Item[]
  adverbs: Item[]
  /** Quem recebe a ação. "lo"/"la" (conhecê-lo) serve tanto para ele quanto para você. */
  objects: ObjectPerson[]
  /** Quantas vezes aparece um reflexivo ("se", "me sinto"), que pode cair sem mudar o sentido. */
  reflexives: number
}

export const stripAccents = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '')

const SHORTHAND: Record<string, string> = {
  vc: 'voce', vcs: 'voces', ce: 'voce', ces: 'voces', cê: 'voce', tb: 'tambem', tbm: 'tambem', n: 'nao', ñ: 'nao', num: 'num', q: 'que', oq: 'o que', pq: 'porque', hj: 'hoje', td: 'tudo', mt: 'muito',
  mto: 'muito', mta: 'muita', msg: 'mensagem', cmg: 'comigo', ctg: 'contigo', blz: 'beleza', vamo: 'vamos', brigado: 'obrigado', brigada: 'obrigada', obg: 'obrigado', peraí: 'espera ai', bora: 'vamos', eh: 'e#', denovo: 'de novo', 'd+': 'demais',
}
const CONTRACTIONS: Record<string, string> = {
  no: 'em o', na: 'em o', nas: 'em o', do: 'de o', da: 'de o', dos: 'de o', das: 'de o', ao: 'a o', aos: 'a o', pelo: 'por o', pela: 'por o', pelos: 'por o', pelas: 'por o',
  num: 'em um', numa: 'em um', nuns: 'em um', numas: 'em um', dum: 'de um', duma: 'de um', pro: 'para o', pra: 'para', pros: 'para o', pras: 'para o',
  neste: 'em este', nesta: 'em este', nestes: 'em este', nestas: 'em este', nesse: 'em este', nessa: 'em este', nesses: 'em este', nessas: 'em este', nisto: 'em isso', nisso: 'em isso',
  naquele: 'em aquele', naquela: 'em aquele', naqueles: 'em aquele', naquelas: 'em aquele', naquilo: 'em aquilo',
  deste: 'de este', desta: 'de este', destes: 'de este', destas: 'de este', desse: 'de este', dessa: 'de este', desses: 'de este', dessas: 'de este', disto: 'de isso', disso: 'de isso',
  daquele: 'de aquele', daquela: 'de aquele', daqueles: 'de aquele', daquelas: 'de aquele', daquilo: 'de aquilo', daqui: 'de aqui', dali: 'de ali', dai: 'de ai',
  comigo: 'com mim', contigo: 'com ti', conosco: 'com nohs', consigo: 'consigo',
}
const ARTICLES = new Set(['o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas'])
const PREPOSITIONS = new Set(['de', 'em', 'para', 'por', 'com', 'a', 'ate', 'desde', 'sobre', 'sem', 'contra', 'entre', 'sob', 'apos'])
const CONTENT_PREPOSITIONS = new Set(['ate', 'desde', 'sem', 'contra', 'entre', 'sob', 'apos', 'sobre'])
const SUBJECTS: Record<string, Person> = { eu: '1', voce: '2', tu: '2', senhor: '2', senhora: '2', ele: '3m', ela: '3f', nohs: '1p', voces: '2p', eles: '3p', elas: '3p', agente: '1p' }
const AFTER_PREPOSITION: Record<string, Person> = { mim: '1', ti: '2', ...SUBJECTS }
const CLITICS: Record<string, Person | 'se' | '3'> = { me: '1', te: '2', lhe: '2', lhes: '2p', nos: '1p', se: 'se' }
const OWNERS: Record<string, Person> = {
  meu: '1', minha: '1', meus: '1', minhas: '1', teu: '2', tua: '2', teus: '2', tuas: '2', seu: '2', sua: '2', seus: '2', suas: '2',
  nosso: '1p', nossa: '1p', nossos: '1p', nossas: '1p', dele: '3m', dela: '3f', deles: '3p', delas: '3p',
}
const NEGATIVES = new Set(['nada', 'ninguem', 'nunca', 'jamais', 'nem'])
export const ADVERBS = new Set(`devagar hoje amanha ontem agora aqui ali la ai ja ainda sempre nunca jamais tambem talvez depois antes logo cedo tarde infelizmente felizmente finalmente
so apenas somente unicamente provavelmente normalmente geralmente frequentemente raramente realmente imediatamente antigamente recentemente atualmente completamente totalmente claramente fluentemente facilmente rapidamente lentamente favor`.split(/\s+/))
const DISCOURSE = new Set(['ne', 'ue'])
const CONJUNCTIONS: Record<string, string> = { e: 'e', ou: 'ou' }
export const ADJECTIVES_BEFORE = new Set('novo bom boa grande otimo pequeno velho belo lindo mau pessimo melhor pior ultimo proximo antigo longo unico excelente pouco muito'.split(' '))
const COPULAS = new Set(['ser', 'estar', 'ir', 'ficar', 'andar'])

const UNITS: Record<string, number> = {
  zero: 0, dois: 2, duas: 2, tres: 3, quatro: 4, cinco: 5, seis: 6, sete: 7, oito: 8, nove: 9, dez: 10, onze: 11, doze: 12, treze: 13, quatorze: 14, catorze: 14, quinze: 15, dezesseis: 16,
  dezessete: 17, dezoito: 18, dezenove: 19, vinte: 20, trinta: 30, quarenta: 40, cinquenta: 50, sessenta: 60, setenta: 70, oitenta: 80, noventa: 90, cem: 100, cento: 100, duzentos: 200, duzentas: 200, trezentos: 300,
  quatrocentos: 400, quinhentos: 500, quinhentas: 500, seiscentos: 600, seiscentas: 600, setecentos: 700, oitocentos: 800, novecentos: 900,
}

/** "vinte e dois" → "22", "duas e meia" → "2:30", "7h" → "7". */
function readNumbers(words: string[]): string[] {
  const out: string[] = []
  for (let index = 0; index < words.length; index += 1) {
    const word = words[index]
    if (word === 'meio' && words[index + 1] === 'dia') { out.push('12h'); index += 1; continue }
    if (word === 'meia' && words[index + 1] === 'noite') { out.push('0h'); index += 1; continue }
    const clock = word.match(/^(\d{1,2})(?:h|:|h)(\d{2})?(?:h|min)?$/)
    if (clock) { out.push(clock[2] && clock[2] !== '00' ? `${Number(clock[1])}:${clock[2]}` : clock[1] === '12' ? '12h' : String(Number(clock[1]))); continue }
    const isNumber = (item: string | undefined) => item !== undefined && (item in UNITS || /^\d+$/.test(item))
    if (!isNumber(word)) { out.push(word); continue }
    let total = word in UNITS ? UNITS[word] : Number(word)
    let last = total
    if (word in UNITS) {
      while (words[index + 1] === 'e' && words[index + 2] in UNITS && UNITS[words[index + 2]] < last && last % 10 === 0 && last >= 20) { last = UNITS[words[index + 2]]; total += last; index += 2 }
      if (words[index + 1] === 'e' && ['um', 'uma'].includes(words[index + 2]) && last % 10 === 0 && last >= 20) { total += 1; index += 2 }
    }
    if (words[index + 1] === 'mil') { total *= 1000; index += 1 }
    if (words[index + 1] === 'e' && words[index + 2] === 'meia') { out.push(`${total}:30`); index += 2; continue }
    if (total <= 24 && words[index + 1] === 'e' && isNumber(words[index + 2]) && [15, 30, 45, 10, 20, 40, 50, 5].includes(UNITS[words[index + 2]] ?? Number(words[index + 2]))) {
      out.push(`${total}:${String(UNITS[words[index + 2]] ?? Number(words[index + 2])).padStart(2, '0')}`); index += 2; continue
    }
    out.push(String(total))
  }
  return out
}

/** Separa o pronome colado ("conhecê-lo", "sente-se") e devolve o infinitivo que perdeu o "r". */
function splitHyphens(word: string): string[] {
  const match = word.match(/^(.+)-(me|te|se|lhe|lhes|nos|lo|la|los|las|o|a|os|as|no|na)$/)
  if (!match) return word.split('-')
  const [, stem, clitic] = match
  if (/^l[oa]s?$/.test(clitic)) {
    const restored = [`${stem}r`, `${stem}s`, `${stem}z`, stem].map(stripAccents).find((form) => readVerb(form).some((reading) => reading.tense === 'inf')) ?? stem
    return [restored, `@${clitic.startsWith('la') ? 'ela' : 'ele'}`]
  }
  if (/^[oa]s?$/.test(clitic) || clitic === 'no' || clitic === 'na') return readVerb(stripAccents(stem)).length ? [stem, `@${/a/.test(clitic) ? 'ela' : 'ele'}`] : word.split('-')
  return readVerb(stripAccents(stem)).length ? [stem, `@${clitic}`] : word.split('-')
}

/** Palavras cruas, sem acento, contrações abertas e artigos fora. Vírgula vira ",". */
export function rawWords(value: string): string[] {
  const text = value
    .normalize('NFC')
    .toLowerCase()
    .replace(/[’´`]/g, "'")
    .replace(/\(([^)]*)\)/g, ' $1 ')
    .replace(/(\d)\s*(?:horas|hrs|hs)\b/g, '$1 horas')
    .replace(/(\d+):(\d{2})\s*h?\b/g, '$1h$2')
    .replace(/\ba gente\b/g, 'agente')
    // Sem os artigos, "todo o dia" (o dia inteiro) viraria "todo dia" (cada dia).
    .replace(/(^|[^\p{L}])tod([oa]) [oa] (dia|noite|semana|manhã|tarde|mês|ano)(?![\p{L}])/gu, '$1$3 inteir$2')
    .replace(/(^|[^\p{L}])é(?=[^\p{L}]|$)/gu, '$1e#')
    .replace(/(^|[^\p{L}])nós(?=[^\p{L}]|$)/gu, '$1nohs')
    .replace(/(^|[^\p{L}])dá(?=[^\p{L}]|$)/gu, '$1dah')
    .replace(/(^|[^\p{L}])da(?= pra | para )/gu, '$1dah')
    .replace(/(^|[^\p{L}])está(?=[^\p{L}]|$)/gu, '$1ta')
    .replace(/(^|[^\p{L}])às(?=[^\p{L}]|$)/gu, '$1as')
    .replace(/(^|[^\p{L}])avó(?=[^\p{L}]|$)/gu, '$1avoh')
    .replace(/(^|[^\p{L}])avô(?=[^\p{L}]|$)/gu, '$1avof')
    .replace(/([,;.!?])/g, ' , ')
    .replace(/[^\p{L}\p{N}#,\s'@-]/gu, ' ')
    .replace(/'/g, '')
    // "Vai dizer (que) não": aqui o "não" é o que a pessoa diz, e não a negação do verbo.
    .replace(/((?:^|\s)(?:diz|dizer|diga|dirá|dira|diria|disse|disseram|fala|falar|fale|falou|falará|responder|respondeu|responde)) (?:que )?não(?=\s*(?:,|$))/gu, '$1 negativa')
  const words = text.split(/\s+/).filter(Boolean)
    .flatMap((word) => (word === ',' ? word : (SHORTHAND[word] ?? word).split(' ')))
    .flatMap((word) => (word.includes('-') ? splitHyphens(word) : word))
    .map((word) => stripAccents(word))
    .filter(Boolean)

  // "nos" pode ser "nós" sem acento, o pronome ("nos vemos") ou "em os".
  const resolved = words.flatMap((word, index) => {
    if (word !== 'nos') return (CONTRACTIONS[word] ?? word).split(' ')
    const next = words[index + 1] ?? ''
    const nextVerb = readVerb(next)
    if (nextVerb.some((reading) => reading.person === '1p')) return words[index - 1] === 'nohs' || words[index - 1] === 'nos' ? '@nos' : '@nos'
    if (next === 'nao' || (index === 0 && nextVerb.length)) return 'nohs'
    if (nextVerb.some((reading) => reading.tense !== 'part') && !next.endsWith('s')) return '@nos'
    if (index === words.length - 1) return 'nohs'
    return ['em', 'o']
  })

  const joined: string[] = []
  for (let index = 0; index < resolved.length; index += 1) {
    const [word, next, after] = [resolved[index], resolved[index + 1], resolved[index + 2]]
    const previous = joined.at(-1)
    if (word === 'de' && next === 'o' && after === 'que') { index += 2; continue }
    if (word === 'o' && next === 'que') { joined.push('oque'); index += 1; if (after === 'e#' && resolved[index + 2] === 'que') index += 2; continue }
    if ((word === 'de' || word === 'da') && next === 'onde') { joined.push('deonde'); index += 1; continue }
    if (word === 'por' && next === 'que') { joined.push('porque'); index += 1; continue }
    if (word === 'guarda' && next === 'chuva') { joined.push('guardachuva'); index += 1; continue }
    if (word === 'sera' && next === 'que') { index += 1; continue }
    if (word === 'um' && next === 'pouco') { joined.push('umpouco'); index += 1; continue }
    if (word === 'um' && next === 'pouquinho') { joined.push('umpouco'); index += 1; continue }
    if (word === 'e#' && next === 'que' && previous && /^(onde|deonde|quando|como|quem|oque|qual|quanto)$/.test(previous)) { index += 1; continue }
    if (word === 'que' && previous && /^(onde|deonde|quando|como|quem|quanto|quantos|quantas)$/.test(previous)) continue
    // "Eu o tenho", "não a ouvi": artigo antes de verbo conjugado, depois de sujeito ou negação, é pronome.
    if (/^(o|a|os|as)$/.test(word) && previous && (previous in SUBJECTS || previous === 'nao') && next && readVerb(next).some((reading) => reading.person)) { joined.push(word.startsWith('a') ? '@ela' : '@ele'); continue }
    if (/^uma?$/.test(word) && previous === 'e' && UNITS[joined.at(-2) ?? ''] >= 20) { joined.push(word); continue }
    if (ARTICLES.has(word)) { if (word === 'a' && (next === undefined || next in AFTER_PREPOSITION)) joined.push('a'); continue }
    joined.push(word)
  }
  return readNumbers(joined)
}

export type Token = { text: string; verbs: VerbReading[]; group?: number; movable?: boolean }

const parsedMembers = new Map<number, string[][]>()

/** As expressões do grupo já em palavras cruas, com os pronomes soltos fora quando a cabeça é um verbo no infinitivo. */
function membersOf(index: number, group: SynonymGroup): string[][] {
  let members = parsedMembers.get(index)
  if (!members) {
    members = group.members.map((member) => {
      const words = rawWords(member).filter((word) => word !== ',')
      const isInfinitive = words.some((word) => readVerb(word).some((reading) => reading.tense === 'inf'))
      return isInfinitive ? words.filter((word) => !(word.replace('@', '') in CLITICS)) : words.map((word) => word.replace('@', ''))
    }).filter((words) => words.length > 0)
    parsedMembers.set(index, members)
  }
  return members
}

export function activeGroups(english: EnglishClues): number[] {
  return synonymGroups().flatMap((group, index) => (!group.trigger || group.trigger.test(english.text) ? [index] : []))
}

const isClitic = (word: string) => word.replace('@', '') in CLITICS && word !== 'nos'

/** Forma de dicionário de um nome ou adjetivo: singular, masculino, sem diminutivo. */
const INVARIANT = new Set('onibus lapis oculos tres mais menos mas depois atras mes pais ingles frances portugues antes apenas pois reves gratis tenis simples demais as nos vezes deus gas'.split(' '))
export function singulars(word: string): string[] {
  if (!word.endsWith('s') || word.length < 3 || INVARIANT.has(word)) return [word]
  const out = [word.slice(0, -1)]
  for (const [from, to] of [['oes', 'ao'], ['aes', 'ao'], ['ais', 'al'], ['eis', 'el'], ['ois', 'ol'], ['uis', 'ul'], ['ens', 'em'], ['ns', 'm'], ['res', 'r'], ['zes', 'z'], ['ses', 's']]) {
    if (word.endsWith(from)) out.push(word.slice(0, -from.length) + to)
  }
  return out
}
export function masculines(word: string): string[] {
  const out = [word]
  if (word.endsWith('a')) out.push(`${word.slice(0, -1)}o`)
  if (word.endsWith('ora')) out.push(word.slice(0, -1))
  if (word.endsWith('esa')) out.push(word.slice(0, -1))
  if (word === 'boa') out.push('bom')
  if (word === 'ma') out.push('mau')
  return out
}
const LEXICAL_INHO = new Set(['sozinho', 'sozinha', 'vizinho', 'vizinha', 'caminho', 'cozinha', 'linha', 'minha', 'galinha', 'rainha', 'carinho', 'vinho', 'farinha', 'adivinha', 'tinha', 'vinha'])
export function undiminished(word: string): string | null {
  if (LEXICAL_INHO.has(word) || !/inh[oa]s?$/.test(word) || word.length < 6) return null
  return word.replace(/zinho(s?)$/, '$1').replace(/zinha(s?)$/, '$1').replace(/inho(s?)$/, 'o$1').replace(/inha(s?)$/, 'a$1')
}
const forms = new Map<string, Set<string>>()
export function baseForms(word: string): Set<string> {
  let set = forms.get(word)
  if (!set) {
    const small = undiminished(word)
    set = new Set([word, ...(small ? [small] : [])].flatMap(singulars).flatMap(masculines))
    if (forms.size > 4000) forms.clear()
    forms.set(word, set)
  }
  return set
}
export const shareBase = (left: string, right: string) => left === right || [...baseForms(left)].some((form) => baseForms(right).has(form))

/** A expressão começa nesta palavra? Devolve quantas palavras ela ocupa, o verbo da cabeça e os pronomes que ficaram no meio. */
function matchMember(words: string[], start: number, member: string[]): { length: number; verbs: VerbReading[]; kept: string[] } | null {
  let cursor = start
  let verbs: VerbReading[] = []
  const kept: string[] = []
  for (let part = 0; part < member.length; part += 1) {
    const wanted = member[part]
    const isInfinitive = readVerb(wanted).some((reading) => reading.tense === 'inf')
    while (part > 0 && words[cursor] && isClitic(words[cursor]) && !(wanted in CLITICS) && words[cursor].replace('@', '') !== wanted) { kept.push(words[cursor]); cursor += 1 }
    const word = words[cursor]
    if (word === undefined) return null
    if (isInfinitive) {
      const own = readVerb(word).filter((reading) => reading.lemma === wanted || reading.lemma === stripAccents(wanted))
      if (!own.length) return null
      if (!verbs.length) verbs = own
    } else if (word.replace('@', '') !== wanted && !(word === 'esta' && wanted === 'ta') && !(word.length > 2 && wanted.length > 2 && shareBase(word, wanted) && !readVerb(wanted).some((reading) => reading.person))) return null
    cursor += 1
  }
  return { length: cursor - start, verbs, kept }
}

export type Occurrence = { group: number; start: number; length: number; verbs: VerbReading[]; kept: string[]; member: string }

export function findOccurrences(words: string[], groups: number[]): Occurrence[] {
  const all = synonymGroups()
  const found: Occurrence[] = []
  for (const group of groups) {
    for (const member of membersOf(group, all[group])) {
      for (let start = 0; start < words.length; start += 1) {
        const match = matchMember(words, start, member)
        if (match) found.push({ group, start, ...match, member: member.join(' ') })
      }
    }
  }
  return found
}

export function toTokens(words: string[], chosen: Occurrence[], english: EnglishClues | null = null): Token[] {
  const tokens: Token[] = []
  const all = synonymGroups()
  for (let index = 0; index < words.length; index += 1) {
    if (words[index] === 'dah' && words[index + 1] === 'para' && english?.has(/\b(?:can|could|possible|able)\b/) && readVerb(words[index + 2] ?? '').some((reading) => reading.tense === 'inf')) {
      tokens.push({ text: 'pode', verbs: (['1s', '3s', '1p', '3p'] as const).map((person) => ({ lemma: 'poder', tense: 'pres', person })) })
      index += 1
      continue
    }
    const hit = chosen.find((occurrence) => occurrence.start === index)
    if (hit) {
      for (const clitic of hit.kept) tokens.push({ text: clitic, verbs: [] })
      const lemma = `§${hit.member}`
      tokens.push({ text: lemma, verbs: hit.verbs.map((reading) => ({ ...reading, lemma })), group: hit.group, movable: all[hit.group].movable })
      index += hit.length - 1
      continue
    }
    tokens.push({ text: words[index], verbs: readVerb(words[index] === 'e#' ? 'eh' : words[index]) })
  }
  return tokens
}

const FINITE = new Set(['pres', 'pret', 'impf', 'plup', 'fut', 'cond', 'perf', 'subjp', 'subji', 'subjf', 'imp'])
const isFinite = (token: Token | undefined) => Boolean(token?.verbs.some((reading) => FINITE.has(reading.tense) && reading.person))
const only = (verbs: VerbReading[], ...tenses: string[]) => verbs.filter((reading) => tenses.includes(reading.tense))

const hasVerb = (token: Token | undefined) => Boolean(token && (token.verbs.length || token.group !== undefined))

function isReflexive(clitic: string, verb: Item | undefined, subject: Person | undefined): boolean {
  if (clitic === 'se') return true
  if (!verb) return false
  const persons = new Set(verb.verbs.map((reading) => reading.person))
  if (clitic === 'me') return subject === '1' || (!subject && persons.has('1s') && !persons.has('3s'))
  if (clitic === 'nos') return subject === '1p' || (!subject && persons.has('1p'))
  if (clitic === 'te') return !subject && persons.has('2s') && !persons.has('3s')
  return false
}

export function parse(tokens: Token[], english: EnglishClues): Reading {
  const items: Item[] = []
  const adverbs: Item[] = []
  const objects: ObjectPerson[] = []
  const anymore = english.has(/\bany ?more\b|\bany longer\b|\bno longer\b/)
  const conditional = english.has(/\bif\b|\bwhether\b|\bwonder/)
  let reflexives = 0
  let prep: string | undefined
  let conj: string | undefined
  let negated = false
  let subject: Person | undefined
  let owner: Person | undefined
  let clause = 0
  let demonstrative: Item['demonstrative']
  const clitics: Array<{ word: string; subject: Person | undefined; at: number }> = []

  const push = (item: Item) => {
    items.push({ ...item, prep, conj, negated: negated || undefined, subject, owner: item.owner ?? owner, demonstrative })
    prep = conj = undefined; negated = false; subject = undefined; owner = undefined; demonstrative = undefined
  }
  const nextReal = (from: number) => {
    for (let index = from; index < tokens.length; index += 1) {
      const token = tokens[index]
      if (token.movable || isClitic(token.text) || token.text === '@nos' || token.text === '@ele' || token.text === '@ela' || token.text === 'nao' || ADVERBS.has(token.text) || token.text === 'so' || (/^(mais|menos|muito|mal|bem)$/.test(token.text) && isFinite(tokens[index + 1]))) continue
      return token
    }
    return undefined
  }

  const adverbAt: Array<{ item: number; clause: number }> = []
  tokens.forEach((token, index) => {
    while (adverbAt.length < adverbs.length) adverbAt.push({ item: items.length, clause })
    const word = token.text
    const previous = tokens[index - 1]?.text
    const next = tokens[index + 1]
    if (word === ',') { clause = items.length; return }
    if (DISCOURSE.has(word)) return
    if (/^(mas|porque|quando|embora|enquanto|porem)$/.test(word)) clause = items.length
    if (token.movable) {
      if (NEGATIVES.has(tokens[index].text)) negated = true
      adverbs.push({ text: word, verbs: [], group: token.group, negated: negated && !nextReal(index + 1) ? true : undefined })
      prep = undefined
      return
    }
    if (anymore && (word === 'mais' || word === 'ja')) { adverbs.push({ text: 'mais', verbs: [] }); return }
    if (word === 'nao') {
      // "Sei não": a negação do fim vale para o verbo que veio antes.
      const spoken = !next && index > 0 && tokens.slice(0, index).every((other) => other.text !== 'nao' && other.text !== ',') ? items.findLast((item) => item.verbs.some((reading) => reading.person)) : undefined
      if (spoken) { spoken.negated = true; return }
      // "Não, obrigado" / "Não, ela não pode": o primeiro "não" é a resposta, não a negação do verbo.
      const standsAlone = next === undefined || next.text === ',' || (index === 0 && tokens.slice(1).some((other) => other.text === 'nao')) || (index === 0 && next.group !== undefined && !next.verbs.length)
      if (standsAlone) push({ text: 'nao', verbs: [] })
      else negated = true
      return
    }
    if (word in CONJUNCTIONS) { conj = CONJUNCTIONS[word]; return }
    if (word === 'que' && index > 0 && previous !== ',' && !(prep && index === 1)) { prep = undefined; return }
    if (word.startsWith('@') || (isClitic(word) && !(word === 'se' && !tokens.slice(0, index).some((other) => /^§?se$/.test(other.text)) && !tokens[index - 1]?.verbs.some((reading) => reading.lemma === 'ir') && next?.verbs.some((reading) => reading.tense === 'subji' || reading.tense === 'subjf')) && !(word === 'se' && (index === 0 || previous === ',' || !hasVerb(next)) && (conditional || !hasVerb(next))))) {
      const name = word.replace('@', '')
      clitics.push({ word: name, subject, at: items.length })
      return
    }
    if (word in AFTER_PREPOSITION) {
      const person = AFTER_PREPOSITION[word]
      const following = nextReal(index + 1)
      if (!prep || prep === 'que') {
        const verbBefore = items.at(-1)
        if (isFinite(following) && !(following && following.verbs.every((reading) => reading.person === '1s') && person !== '1')) { subject = person; return }
        if (person !== '1' && verbBefore?.verbs.some((reading) => COPULAS.has(reading.lemma) && reading.person)) { verbBefore.subject ??= person; return }
        if (index > 0 && verbBefore?.verbs.length) { objects.push(person); return }
        push({ text: `@${person}`, verbs: [] })
        return
      }
      if (prep === 'para' || prep === 'a') {
        if (tokens[index + 1]?.verbs.some((reading) => reading.tense === 'inf' || reading.tense === 'subjf')) { subject = person; return }
        objects.push(person); prep = undefined; return
      }
      push({ text: `@${person}`, verbs: [] })
      return
    }
    if (word in OWNERS) {
      if (word.startsWith('del')) {
        const last = items.at(-1)
        if (last && !last.owner && !(last.verbs.some((reading) => reading.person) && !/[oa]s?$/.test(last.text))) last.owner = OWNERS[word]
        else push({ text: `@${OWNERS[word]}`, verbs: [], owner: undefined })
        return
      }
      const following = tokens[index + 1]
      if (!following || following.text === ',' || PREPOSITIONS.has(following.text) || following.movable || ADVERBS.has(following.text)) push({ text: `@de${OWNERS[word]}`, verbs: [] })
      else owner = OWNERS[word]
      return
    }
    if (/^(este|esta|estes|estas|esse|essa|esses|essas|aquele|aquela|aqueles|aquelas)$/.test(word) && !(word === 'esta' && isEstar(tokens, index, subject))) {
      const kind = word.startsWith('aquel') ? 'aquele' : 'este'
      const following = tokens[index + 1]
      const isPronoun = !following || following.text === ',' || PREPOSITIONS.has(following.text) || following.text === 'nao' || following.text === 'e#' || following.text === 'aqui' || (isFinite(following) && following.verbs.some((reading) => COPULAS.has(reading.lemma) || reading.lemma === 'dever'))
      if (isPronoun) { push({ text: kind === 'aquele' ? '@aquilo' : '@isso', verbs: [] }); if (following?.text === 'aqui') tokens[index + 1] = { text: ',', verbs: [] } } else demonstrative = kind
      return
    }
    if (word === 'isso' || word === 'isto') { push({ text: '@isso', verbs: [] }); return }
    if (word === 'aquilo') { push({ text: '@aquilo', verbs: [] }); return }
    if (PREPOSITIONS.has(word) && !token.group) {
      if (CONTENT_PREPOSITIONS.has(word)) push({ text: word === 'apos' ? 'depois' : word, verbs: [] })
      else prep = word
      return
    }
    if (ADVERBS.has(word)) {
      if (NEGATIVES.has(word)) negated = true
      adverbs.push({ text: word, verbs: [] })
      prep = undefined
      return
    }
    if (NEGATIVES.has(word)) {
      const verb = items.slice(clause).findLast((item) => item.verbs.some((reading) => reading.person))
      if (verb) verb.negated = true
      push({ text: word, verbs: [] })
      if (!verb) negated = true
      return
    }
    if (word === 'nenhum' || word === 'nenhuma') {
      if (items.slice(clause).some((item) => item.text === 'sem')) return
      const verb = items.slice(clause).findLast((item) => item.verbs.some((reading) => reading.person))
      if (verb) verb.negated = true
      else push({ text: 'nenhum', verbs: [] })
      return
    }
    push({ text: word, verbs: token.verbs, group: token.group })
  })
  adverbs.forEach((adverb, index) => {
    const at = adverbAt[index]
    if (at) adverb.host = (items.slice(at.clause, at.item).findLast((item) => item.verbs.length) ?? items.slice(at.item).find((item) => item.verbs.length))?.verbs[0].lemma
  })
  if (prep || conj) push({ text: conj ?? prep ?? '', verbs: [] })
  if (subject) push({ text: `@${subject}`, verbs: [] })
  if (negated && items.length) items.at(-1)!.negated = true

  // "Estou sem dinheiro" = "não tenho dinheiro".
  for (let index = 0; index < items.length - 1; index += 1) {
    const being = items[index].verbs.filter((reading) => reading.lemma === 'estar' && reading.person)
    if (!being.length || items[index + 1].text !== 'sem' || items[index].negated) continue
    items[index] = { ...items[index], text: 'ter', negated: true, verbs: being.map((reading) => ({ ...reading, lemma: 'ter' })) }
    items.splice(index + 1, 1)
    for (const clitic of clitics) if (clitic.at > index) clitic.at -= 1
  }

  const merged = mergeChains(items, adverbs, english)
  // Com um nome logo antes, quem faz é ele: em "o braço dói" e "o trem sai" o verbo não está na forma de "eu".
  merged.items.forEach((item, index) => {
    const before = merged.items[index - 1]
    if (item.subject || !before || before.prep || before.verbs.length || before.text.startsWith('@') || /^(quem|que|oque|onde|quando|como|porque|sim|nao|mas)$/.test(before.text)) return
    if (item.verbs.some((reading) => reading.person === '1s') && item.verbs.some((reading) => reading.person === '3s')) item.verbs = item.verbs.filter((reading) => reading.person !== '1s')
  })
  // "A gente alugou um carro e rodou": o segundo verbo continua falando de nós.
  let shared: Person | undefined
  for (const item of merged.items) {
    const finite = item.verbs.filter((reading) => reading.person)
    if (!finite.length) continue
    if (item.subject) shared = item.subject === '1p' && finite.some((reading) => reading.person === '3s') ? '1p' : undefined
    else if (shared && item.conj === 'e' && finite.every((reading) => reading.person === '3s')) item.subject = shared
  }
  for (const clitic of clitics) {
    const verb = merged.map[clitic.at] ?? merged.map[clitic.at - 1]
    if (clitic.word === 'ele' || clitic.word === 'ela') { objects.push(clitic.word === 'ele' ? 'lo' : 'la'); continue }
    const previousFinite = verb?.verbs.some((reading) => reading.person) ? verb : [...merged.items].slice(0, merged.items.indexOf(verb!)).findLast((item) => item.verbs.some((reading) => reading.person)) ?? verb
    if (isReflexive(clitic.word, previousFinite, clitic.subject ?? previousFinite?.subject)) reflexives += 1
    else objects.push(CLITICS[clitic.word] as Person)
  }
  return { items: merged.items, adverbs, objects, reflexives }
}

/** "esta" sem acento: verbo "está" ou demonstrativo? */
function isEstar(tokens: Token[], index: number, subject: Person | undefined): boolean {
  if (subject) return true
  const previous = tokens[index - 1]
  const next = tokens[index + 1]
  if (previous && (previous.text === 'nao' || previous.text === 'onde' || previous.text === 'deonde' || previous.text === 'como' || previous.text === 'quem' || isClitic(previous.text))) return true
  if (next?.verbs.some((reading) => reading.tense === 'ger')) return true
  if (index === 0) return Boolean(next && (ADVERBS.has(next.text) || next.verbs.some((reading) => reading.tense === 'part') || PREPOSITIONS.has(next.text) || /^(frio|quente|tudo|nublado|sol|bom|certo|muito|tarde|cedo|ensolarado|ok|livre|legal|otimo)$/.test(next.text)))
  return !PREPOSITIONS.has(previous.text) && previous.verbs.every((reading) => !reading.person)
}

/** Junta verbo auxiliar e principal: "vou ligar" é futuro de ligar, "estou esperando" é presente em curso de esperar. */
function mergeChains(items: Item[], adverbs: Item[], english: EnglishClues) {
  const out: Item[] = []
  const map: Item[] = []
  const usedTo = english.has(/\bused? to\b/)
  for (let index = 0; index < items.length; index += 1) {
    let item = items[index]
    const covered = [index]
    for (;;) {
      const next = items[index + 1]
      if (!next || next.conj || next.negated || next.subject || next.demonstrative || next.owner) break
      const main = (readings: VerbReading[], from: VerbReading[], tense: (reading: VerbReading) => VerbReading['tense'] | null, extra: Partial<Item> = {}): Item => ({
        ...next, ...extra, chained: true, prep: item.prep, conj: item.conj, negated: item.negated, subject: item.subject, owner: undefined, text: next.text,
        verbs: from.flatMap((auxiliary) => { const result = tense(auxiliary); return result ? readings.map((reading) => ({ lemma: reading.lemma, tense: result, person: auxiliary.person })) : [] }),
      })
      const of = (lemma: string) => item.verbs.filter((reading) => reading.lemma === lemma)
      const infinitives = only(next.verbs, 'inf')
      const gerunds = only(next.verbs, 'ger')
      const participles = next.text.endsWith('o') ? only(next.verbs, 'part') : []
      let joined: Item | null = null
      if (infinitives.length && !next.prep && of('ir').some((reading) => ['pres', 'impf', 'fut', 'cond'].includes(reading.tense)) && !item.progressive) joined = main(infinitives, only(of('ir'), 'pres', 'impf', 'fut', 'cond'), (reading) => (reading.tense === 'pres' || reading.tense === 'fut' ? 'fut' : 'cond'))
      else if (infinitives.length && of('estar').length && (!next.prep || next.prep === 'a')) joined = main(infinitives, of('estar'), (reading) => reading.tense, { progressive: true })
      else if (gerunds.length && of('estar').length) joined = main(gerunds, of('estar'), (reading) => reading.tense, { progressive: true })
      else if (participles.length && (of('ter').length || of('haver').length) && !next.prep) {
        joined = main(participles, [...of('ter'), ...of('haver')], (reading) => (reading.tense === 'pres' ? 'perf' : ['impf', 'pret'].includes(reading.tense) ? 'plup' : reading.tense), { progressive: undefined })
      } else if (infinitives.length && of('costumar').length) {
        if (!usedTo) adverbs.push({ text: 'normalmente', verbs: [] })
        joined = main(infinitives, of('costumar'), (reading) => reading.tense)
      }
      if (!joined || !joined.verbs.length) break
      item = joined
      index += 1
      covered.push(index)
    }
    out.push(item)
    for (const position of covered) map[position] = item
  }
  return { items: out, map }
}
