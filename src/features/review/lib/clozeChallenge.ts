/** Build a prompt from an existing sentence; no generated content is saved. */
export type ClozeChallenge = {
  segments: string[]
  answers: string[]
  options: string[]
  /** Banana peels: options built to look like an answer (a confusable word, another form, a near spelling). */
  traps: string[]
}

const COMMON = new Set('a an the i you he she it we they me him her us them my your his its our their am is are was were be been being do does did have has had can could would should will shall may might must to of in on at for with from by as and or but if than that this these those what where when who why how not no yes very just there here'.split(' '))
const WORD = /[A-Za-z]+(?:['’][A-Za-z]+)*/g
const GRAMMAR_OPTIONS: Record<string, string[]> = { am: ['is', 'are'], is: ['am', 'are'], are: ['am', 'is'], was: ['is', 'were'], were: ['was', 'are'], has: ['have', 'had'], have: ['has', 'had'], had: ['has', 'have'], do: ['does', 'did'], does: ['do', 'did'], did: ['do', 'does'] }

/** Pairs learners mix up: homophones, near spellings and words that look like Portuguese ones. */
const CONFUSABLE_GROUPS = [
  ['their', 'there'], ['then', 'than'], ['affect', 'effect'], ['lose', 'loose'], ['quite', 'quiet'], ['accept', 'except'],
  ['advice', 'advise'], ['through', 'though', 'thought'], ['weather', 'whether'], ['already', 'all ready'], ['your', "you're"],
  ['while', 'whilst'], ['check', 'cheque'], ['about', 'around'], ['since', 'for'], ['during', 'while'], ['bring', 'take'],
  ['borrow', 'lend'], ['learn', 'teach'], ['look', 'see', 'watch'], ['hear', 'listen'], ['say', 'tell'], ['make', 'do'],
  ['actually', 'currently'], ['pretend', 'intend'], ['realize', 'perceive'], ['college', 'school'], ['assist', 'attend'],
  ['library', 'bookstore'], ['parents', 'relatives'], ['push', 'pull'], ['exit', 'success'], ['eventually', 'occasionally'],
  ['sensible', 'sensitive'], ['fabric', 'factory'], ['lunch', 'snack'], ['costume', 'custom'], ['tax', 'fee'],
  ['remember', 'remind'], ['expect', 'wait'], ['hope', 'wish'], ['raise', 'rise'], ['lay', 'lie'], ['meet', 'know'],
  ['travel', 'trip'], ['work', 'job'], ['fun', 'funny'], ['bored', 'boring'], ['tired', 'tiring'], ['excited', 'exciting'],
  ['interested', 'interesting'], ['been', 'being'], ['seen', 'saw'], ['gone', 'went'], ['done', 'did'], ['taken', 'took'],
  ['later', 'latter'], ['dessert', 'desert'], ['breath', 'breathe'], ['cloth', 'clothes'], ['every', 'very'], ['ever', 'even'],
  ['know', 'now'], ['where', 'were'], ['weak', 'week'], ['right', 'write'], ['buy', 'by'], ['piece', 'peace'], ['hole', 'whole'],
]
const CONFUSABLES = new Map<string, string[]>()
for (const group of CONFUSABLE_GROUPS) for (const word of group) CONFUSABLES.set(word, [...(CONFUSABLES.get(word) ?? []), ...group.filter(other => other !== word && !other.includes(' '))])

const VOWEL_SLIP: Record<string, string> = { a: 'e', e: 'a', i: 'e', o: 'u', u: 'o' }

/** Other forms of the same word: plausible on sight, wrong in the sentence. */
function otherForms(word: string) {
  if (word.endsWith('ing') && word.length > 5) return [word.slice(0, -3) + 'ed', word.slice(0, -3)]
  if (word.endsWith('ied')) return [word.slice(0, -3) + 'y', word.slice(0, -3) + 'ying']
  if (word.endsWith('ed') && word.length > 4) return [word.slice(0, -2) + 'ing', word.slice(0, -2)]
  if (word.endsWith('ly') && word.length > 5) return [word.slice(0, -2)]
  if (word.endsWith('s') && !word.endsWith('ss') && word.length > 4) return [word.slice(0, -1)]
  if (word.endsWith('e')) return [word + 'd', word.slice(0, -1) + 'ing']
  if (word.endsWith('y')) return [word.slice(0, -1) + 'ies', word + 's']
  return [word + 's', word + 'ed']
}

/** One letter off: a swapped vowel or a doubled consonant, the slips people make when writing from memory. */
function nearSpellings(word: string) {
  const out: string[] = []
  const vowel = [...word].findIndex((char, index) => index > 0 && index < word.length - 1 && VOWEL_SLIP[char])
  if (vowel > 0) out.push(word.slice(0, vowel) + VOWEL_SLIP[word[vowel]] + word.slice(vowel + 1))
  const consonant = [...word].findIndex((char, index) => index > 0 && index < word.length - 1 && /[bcdfglmnprst]/.test(char) && word[index - 1] !== char && word[index + 1] !== char)
  if (consonant > 0) out.push(word.slice(0, consonant + 1) + word[consonant] + word.slice(consonant + 1))
  return out
}

function matchCase(model: string, word: string) {
  return model[0] === model[0].toUpperCase() && model[0] !== model[0].toLowerCase() ? word[0].toUpperCase() + word.slice(1) : word
}

/** Banana peels for one answer, best first: a word learners confuse with it, another form of it, a near spelling. */
export function bananaPeels(answer: string) {
  const word = answer.toLowerCase()
  const kinds = [CONFUSABLES.get(word) ?? [], word.length >= 4 ? otherForms(word) : [], word.length >= 4 ? nearSpellings(word) : []]
  const seen = new Set([word])
  const picks: string[] = []
  // Take the best of each kind first, so a card mixes a confusable, a form and a spelling when it can.
  for (let round = 0; round < 3; round++) for (const kind of kinds) {
    const candidate = kind[round]
    if (candidate && !seen.has(candidate) && /^[a-z']+$/.test(candidate)) { seen.add(candidate); picks.push(matchCase(answer, candidate)) }
  }
  return picks
}

export function buildClozeChallenge(sentence: string, otherSentences: readonly string[]): ClozeChallenge | null {
  const matches = [...sentence.matchAll(WORD)]
  if (matches.length < 3) return null
  const original = new Set(matches.map(match => match[0].toLowerCase()))
  const candidates = matches.slice(1, -1).filter(match => match[0].length >= 4 && !COMMON.has(match[0].toLowerCase()) && !match[0].includes("'") && !match[0].includes('’') && matches.filter(m => m[0].toLowerCase() === match[0].toLowerCase()).length === 1)
  const pool = new Map<string, string>()
  for (const phrase of otherSentences) for (const match of phrase.matchAll(WORD)) {
    const word = match[0].toLowerCase()
    if (word.length >= 4 && !COMMON.has(word) && !original.has(word) && !word.includes("'") && !word.includes('’')) pool.set(word, word)
  }
  const middle = (sentence.length - 1) / 2
  const closestToMiddle = (words: RegExpExecArray[]) => words.reduce((best, current) => Math.abs(current.index - middle) < Math.abs(best.index - middle) ? current : best)
  const maxGaps = matches.length >= 12 ? 3 : matches.length >= 6 ? 2 : 1
  let targets = candidates.length ? [closestToMiddle(candidates)] : []
  // Leave a visible word between gaps, and preserve the beginning and end for context.
  const distance = (candidate: RegExpExecArray) => Math.min(...targets.map(target => Math.abs(matches.indexOf(candidate) - matches.indexOf(target))))
  while (targets.length && targets.length < maxGaps) {
    const remaining = candidates.filter(candidate => distance(candidate) >= 2)
    if (!remaining.length) break
    targets.push(remaining.reduce((best, candidate) => distance(candidate) > distance(best) ? candidate : best))
  }
  let distractors: string[]
  if (!targets.length || targets.length === 1 && pool.size < 2) {
    const grammar = matches.slice(1, -1).filter(match => GRAMMAR_OPTIONS[match[0].toLowerCase()]?.every(option => !original.has(option)))
    if (!grammar.length) return null
    targets = [closestToMiddle(grammar)]
    distractors = GRAMMAR_OPTIONS[targets[0][0].toLowerCase()]
  } else {
    const lengthDistance = (word: string) => Math.min(...targets.map(target => Math.abs(word.length - target[0].length)))
    distractors = [...pool.values()].sort((a, b) => lengthDistance(a) - lengthDistance(b) || a.localeCompare(b)).slice(0, 2)
  }
  targets.sort((a, b) => (a.index ?? 0) - (b.index ?? 0))
  const answers = targets.map(target => target[0])
  const segments: string[] = []
  let cursor = 0
  for (const target of targets) {
    segments.push(sentence.slice(cursor, target.index))
    cursor = (target.index ?? 0) + target[0].length
  }
  segments.push(sentence.slice(cursor))
  const taken = new Set([...original, ...answers.map(answer => answer.toLowerCase())])
  const traps: string[] = []
  const trapsPerAnswer = answers.length === 1 ? 2 : 1
  for (const answer of answers) {
    let added = 0
    for (const peel of bananaPeels(answer)) {
      if (added === trapsPerAnswer || traps.length + answers.length >= 6) break
      if (taken.has(peel.toLowerCase())) continue
      taken.add(peel.toLowerCase()); traps.push(peel); added++
    }
  }
  const room = Math.max(0, Math.min(answers.length === 1 ? 1 : 2, 6 - answers.length - traps.length))
  const others = distractors.filter(word => !taken.has(word.toLowerCase())).slice(0, traps.length ? room : distractors.length)
  const options = [...answers, ...traps, ...others]
  // Stable shuffle so the word bank does not reveal the order of the answers.
  let seed = [...sentence].reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) >>> 0, 0)
  for (let i = options.length - 1; i > 0; i--) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const j = seed % (i + 1)
    ;[options[i], options[j]] = [options[j], options[i]]
  }
  return { segments, answers, options, traps }
}
