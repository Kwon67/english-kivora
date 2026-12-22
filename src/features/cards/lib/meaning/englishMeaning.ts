import { normalizeSpeechPhrase } from '@/features/game/lib/speech-scoring'
import { englishGroups } from './englishSynonyms'

/**
 * A mesma ideia dita de outro jeito em inglês.
 *
 * Aqui a pessoa produz a frase que está aprendendo, então a régua é outra: vale trocar por uma forma que também é
 * inglês certo e diz o que o português pediu ("I like to cook" por "I like cooking"), nunca por algo que só dá para
 * entender ("He don't have a job"). Por isso as trocas são listas de formas prontas, e o resto da frase tem que
 * bater palavra por palavra.
 */

/** Particípio → passado: "I have lost my keys" = "I lost my keys" quando a frase não diz quando foi. */
const PAST_OF: Record<string, string> = {
  seen: 'saw', gone: 'went', done: 'did', forgotten: 'forgot', eaten: 'ate', taken: 'took', broken: 'broke', written: 'wrote', come: 'came', spoken: 'spoke', gotten: 'got', known: 'knew', given: 'gave', begun: 'began',
  drunk: 'drank', driven: 'drove', fallen: 'fell', grown: 'grew', chosen: 'chose', worn: 'wore', flown: 'flew', stolen: 'stole', been: 'was',
}
const BASE_OF: Record<string, string> = {
  saw: 'see', went: 'go', did: 'do', forgot: 'forget', ate: 'eat', took: 'take', broke: 'break', wrote: 'write', came: 'come', spoke: 'speak', got: 'get', knew: 'know', gave: 'give', began: 'begin', drank: 'drink',
  drove: 'drive', fell: 'fall', chose: 'choose', lost: 'lose', made: 'make', bought: 'buy', found: 'find', left: 'leave', told: 'tell', read: 'read', met: 'meet', brought: 'bring', heard: 'hear', slept: 'sleep', had: 'have',
  sent: 'send', paid: 'pay', felt: 'feel', kept: 'keep', said: 'say', thought: 'think', won: 'win', put: 'put', cut: 'cut', hurt: 'hurt', built: 'build', spent: 'spend', understood: 'understand', caught: 'catch', taught: 'teach',
}
const DATED = /\b(?:yesterday|last|ago|in \d{4}|when|earlier|at \d|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/
const LASTING = /\b(?:for|since|ever|never|already|yet|just|so far|been)\b/

const pastOf = (participle: string) => PAST_OF[participle] ?? (participle in BASE_OF || participle.endsWith('ed') ? participle : null)
const baseOf = (past: string) => BASE_OF[past] ?? (past.endsWith('ied') ? `${past.slice(0, -3)}y` : null)

function ingOf(verb: string): string[] {
  if (verb.endsWith('ie')) return [`${verb.slice(0, -2)}ying`]
  if (verb.endsWith('ee')) return [`${verb}ing`]
  if (verb.endsWith('e')) return [`${verb.slice(0, -1)}ing`]
  return [`${verb}ing`, `${verb}${verb.at(-1)}ing`]
}

const FUTURE: Array<[string, string]> = [
  ['i will', 'i am going to'], ['you will', 'you are going to'], ['he will', 'he is going to'], ['she will', 'she is going to'], ['it will', 'it is going to'], ['we will', 'we are going to'], ['they will', 'they are going to'],
  ['i will not', 'i am not going to'], ['he will not', 'he is not going to'], ['she will not', 'she is not going to'], ['it will not', 'it is not going to'], ['we will not', 'we are not going to'], ['they will not', 'they are not going to'],
]

/** Só o que muda a gramática da frase; as trocas de palavra ficam nos grupos. */
function grammarVariants(phrase: string, portuguese: string): string[] {
  const out = new Set<string>()
  const text = ` ${phrase} `
  for (const pair of FUTURE) for (const [from, to] of [pair, [pair[1], pair[0]]]) if (text.includes(` ${from} `)) out.add(text.replace(` ${from} `, ` ${to} `).trim())
  // "I am traveling next month" = "I am going to travel next month".
  const planned = text.match(/ (i am|you are|he is|she is|we are|they are) going to ([a-z]+) /) ?? text.match(/ (i|you|he|she|we|they) will ([a-z]+) /)
  if (planned && /\b(?:tomorrow|tonight|next|soon|later|\w+day|this weekend)\b/.test(text)) {
    const subject = { i: 'i am', you: 'you are', he: 'he is', she: 'she is', we: 'we are', they: 'they are' }[planned[1]] ?? planned[1]
    for (const ing of ingOf(planned[2])) out.add(text.replace(planned[0], ` ${subject} ${ing} `).trim())
  }
  // "Vou encontrar meu amigo amanhã" ensinado como "I'm meeting my friend tomorrow": "will" e "going to" também dizem.
  const agreed = /(?:^|[^\p{L}])(?:vou|vai|vamos|vão)(?![\p{L}])/iu.test(portuguese) && text.match(/ (i am|you are|he is|she is|we are|they are) (?!going to)([a-z]+)ing /)
  if (agreed) for (const base of [agreed[2], `${agreed[2]}e`, agreed[2].replace(/(.)\1$/, '$1')]) {
    out.add(text.replace(agreed[0], ` ${agreed[1]} going to ${base} `).trim())
    out.add(text.replace(agreed[0], ` ${agreed[1].split(' ')[0]} will ${base} `).trim())
  }
  const trying = text.match(/ (try|tries|tried|trying) ([a-z]+)ing /)
  if (trying) for (const base of [trying[2], `${trying[2]}e`, trying[2].replace(/(.)\1$/, '$1')]) out.add(text.replace(trying[0], ` ${trying[1]} to ${base} `).trim())
  const liking = text.match(/ (like|likes|love|loves|hate|hates|prefer|prefers|start|starts|started|begin|begins|began) to ([a-z]+) /)
  if (liking) for (const ing of ingOf(liking[2])) out.add(text.replace(liking[0], ` ${liking[1]} ${ing} `).trim())
  const doing = text.match(/ (like|likes|love|loves|hate|hates|prefer|prefers|started|starts) ([a-z]+)ing /)
  if (doing && !/^(even|morn|noth|someth|everyth|anyth|dur)$/.test(doing[2])) {
    const stem = doing[2]
    for (const base of [stem, `${stem}e`, stem.replace(/(.)\1$/, '$1')]) out.add(text.replace(doing[0], ` ${doing[1]} to ${base} `).trim())
  }
  if (!DATED.test(text)) {
    const simple = text.match(/ (i|you|we|they|he|she|it) ([a-z]+) /)
    if (simple && (simple[2] in BASE_OF || simple[2].endsWith('ed'))) {
      const have = /^(he|she|it)$/.test(simple[1]) ? 'has' : 'have'
      const participles = Object.entries(PAST_OF).filter(([, past]) => past === simple[2]).map(([participle]) => participle)
      for (const participle of participles.length ? participles : [simple[2]]) out.add(text.replace(simple[0], ` ${simple[1]} ${have} ${participle} `).trim())
    }
    const negative = text.match(/ (i|you|we|they|he|she|it) did not ([a-z]+) /)
    if (negative) for (const participle of participlesOf(negative[2])) out.add(text.replace(negative[0], ` ${negative[1]} ${/^(he|she|it)$/.test(negative[1]) ? 'has' : 'have'} not ${participle} `).trim())
  }
  const perfect = text.match(/ (i|you|we|they|he|she|it) (?:have|has) ([a-z]+) /)
  if (perfect && !LASTING.test(text)) { const past = pastOf(perfect[2]); if (past && past !== 'was') out.add(text.replace(perfect[0], ` ${perfect[1]} ${past} `).trim()) }
  const asked = text.match(/ (?:have|has) (you|he|she|they|we) (?:ever |already )?([a-z]+) /)
  if (asked) {
    const past = pastOf(asked[2])
    const base = past ? baseOf(past) ?? (past.endsWith('ed') ? past.slice(0, -2) : null) : null
    if (base && past !== 'was') out.add(text.replace(asked[0], ` did ${asked[1]} ${base} `).trim())
    const have = /^(he|she)$/.test(asked[1]) ? 'has' : 'have'
    for (const word of ['', 'ever ', 'already ']) out.add(text.replace(asked[0], ` ${have} ${asked[1]} ${word}${asked[2]} `).trim())
  }
  // "The hotel has seventy rooms" = "There are seventy rooms in the hotel".
  const owns = text.match(/^ the ([a-z]+) has (.+) $/)
  if (owns) for (const verb of ['is', 'are']) out.add(`there ${verb} ${owns[2]} in the ${owns[1]}`)
  const once = text.match(/ did (you|he|she|they|we) ([a-z]+) /)
  if (once && !DATED.test(text)) for (const participle of participlesOf(once[2])) out.add(text.replace(once[0], ` ${/^(he|she)$/.test(once[1]) ? 'has' : 'have'} ${once[1]} ${participle} `).trim())
  const age = text.match(/ (?:is|am|are) \d+ years old /)
  if (age) out.add(text.replace(' years old ', ' ').trim())
  const waited = text.match(/ (have|has) been ([a-z]+)ing /)
  if (waited) out.add(text.replace(waited[0], ` ${waited[1]} ${waited[2]}ed `).trim())
  out.delete(phrase)
  return [...out]
}

const participlesOf = (base: string) => {
  const past = Object.entries(BASE_OF).find(([, verb]) => verb === base)?.[0]
  if (!past) return [base.endsWith('e') ? `${base}d` : `${base}ed`]
  const irregular = Object.entries(PAST_OF).filter(([, form]) => form === past).map(([participle]) => participle)
  return irregular.length ? irregular : [past]
}

const MOVABLE = '(?:please|(?:tomorrow|yesterday) (?:morning|afternoon|evening|night)|often|frequently|today|tomorrow|yesterday|now|right now|tonight|later|again|usually|sometimes|normally|generally|here|outside|unfortunately|finally|maybe|last (?:night|week|month|year|summer|winter|spring|fall)|next (?:week|month|year|summer|winter|spring|fall)|every (?:day|morning|night|week|year)|(?:once|twice|\\d+ times) (?:a|per) (?:day|week|month|year)|this (?:morning|week|weekend|month|year|afternoon|evening)|in the (?:morning|afternoon|evening)|at night|at \\d+(?::\\d+)?|(?:next |last |this )?(?:mon|tues|wednes|thurs|fri|satur|sun)days?(?: (?:morning|afternoon|evening|night))?|on weekends|yesterday night|yesterday evening)'
const AT_START = new RegExp(`^(${MOVABLE}) (.+)$`)
const AT_END = new RegExp(`^(.+) (${MOVABLE})$`)

/** "Today it is very cold" e "It is very cold today" viram a mesma sequência: o tempo da frase vai para o fim. */
function settleOrder(phrase: string): string {
  const parts: string[] = []
  let rest = phrase
  for (;;) {
    const start = rest.match(AT_START)
    const end = rest.match(AT_END)
    if (end) { parts.push(end[2]); rest = end[1]; continue }
    if (start) { parts.push(start[1]); rest = start[2]; continue }
    break
  }
  rest = rest.replace(/^(i|you|we|they|he|she) (usually|sometimes|normally|generally|often|frequently) /, (_, subject, adverb) => { parts.push(adverb); return `${subject} ` })
  return parts.length ? `${rest} | ${parts.sort().join(' | ')}` : rest
}

/** Grafia britânica: as duas estão certas. */
const AMERICAN: Array<[RegExp, string]> = [
  [/\b(col|fav|flav|hon|lab|neighb|hum|rum|harb|behavi)our/g, '$1or'],
  [/\b(cent|theat|lit|met|fib)re(s?)\b/g, '$1er$2'],
  [/\b(travel|cancel|model|label|level|marvel)l(ing|ed|er|ers|ous)\b/g, '$1$2'],
  [/\b(organ|real|recogn|apolog|special|memor|critic|final|general|prior|summar)is(e|es|ed|ing)\b/g, '$1iz$2'],
  [/\bgrey/g, 'gray'], [/\bpractise/g, 'practice'], [/\blicence/g, 'license'], [/\bcheque/g, 'check'], [/\bpyjamas\b/g, 'pajamas'], [/\bprogramme(s?)\b/g, 'program$1'],
  // Não é grafia, mas também não muda nada: "on Saturday" e "Saturday", "Rio de Janeiro" e "Rio".
  [/\bon ((?:mon|tues|wednes|thurs|fri|satur|sun)days?)\b/g, '$1'], [/\brio de janeiro\b/g, 'rio'],
  [/\b(\d+) (?:o clock|oclock)\b/g, '$1'],
  [/\bjewellery\b/g, 'jewelry'], [/\btyre(s?)\b/g, 'tire$1'], [/\blearnt\b/g, 'learned'], [/\bdreamt\b/g, 'dreamed'],
]

/** "She's got" é "has got", não "is got"; e o "that" depois de "I think" pode faltar. */
const readPhrase = (phrase: string) => AMERICAN.reduce((text, [british, american]) => text.replace(british, american), normalizeSpeechPhrase(phrase.replace(/[’‘]/g, "'").replace(/^((?:if|when|after|before|because|although|while|as soon as|since|until|unless)\b[^,]+), ([^,]+?)[.!]?$/i, '$2 $1').replace(/'s (got|been|gone|done|lost|made|had)\b/gi, ' has $1'))
  // "The keys that you lost" = "the keys you lost"; "I think that he…" = "I think he…".
  .replace(/\b(?!is |are |was |were |like |do |does |did |not |all |so |now |if |and |but |than )(\w+) (?:that|which|whom|who) (?=(?:i|you|he|she|we|they|my|your|his|her|our|their)\b)/g, '$1 ')
  .replace(/\b(think|thinks|thought|know|knows|knew|believe|say|says|said|hope|sure|told \w+|guess) that (?=(?:it|the|this)\b)/g, '$1 '))

const has = (text: string, member: string) => ` ${text} `.includes(` ${member} `)
const swap = (text: string, from: string, to: string) => ` ${text} `.replace(` ${from} `, ` ${to} `).trim()

const MAX_STATES = 220

/** Verdadeiro quando dá para sair da frase digitada e chegar à ensinada só com trocas que mantêm o sentido. */
export function sameEnglishMeaning(input: string, taught: string, portuguese: string): boolean {
  const expected = readPhrase(taught)
  // "Please" a mais é só gentileza num pedido.
  const polite = !has(expected, 'please') && /^(?:can|could|may|would|will|i would like|i want|do not|[a-z]+ (?:me|the|your|this|that|it)\b)/.test(expected)
  const given = polite ? readPhrase(input).replace(/^please | please$/g, '').trim() : readPhrase(input)
  if (!given || !expected) return false
  const targets = [expected, ...grammarVariants(expected, portuguese)]
  const settled = new Set(targets.map(settleOrder))
  if (settled.has(settleOrder(given))) return true

  const active = englishGroups().filter((group) => !group.trigger || group.trigger.test(portuguese))
  for (const target of targets) {
    const steps: Array<[string, string]> = []
    for (const group of active) {
      const wanted = group.members.filter((member) => has(target, member))
      if (!wanted.length) continue
      for (const member of group.members) if (has(given, member)) for (const goal of wanted) if (goal !== member) steps.push([member, goal])
    }
    if (!steps.length) continue
    steps.sort((one, two) => two[0].length + two[1].length - one[0].length - one[1].length)
    const goal = settleOrder(target)
    const seen = new Set([given])
    let layer = [given]
    for (let depth = 0; depth < 3 && layer.length && seen.size < MAX_STATES; depth += 1) {
      const next: string[] = []
      for (const text of layer) {
        for (const [from, to] of steps) {
          if (!has(text, from)) continue
          const changed = swap(text, from, to)
          if (seen.has(changed)) continue
          if (settleOrder(changed) === goal) return true
          seen.add(changed)
          next.push(changed)
        }
      }
      layer = next
    }
  }
  return false
}
