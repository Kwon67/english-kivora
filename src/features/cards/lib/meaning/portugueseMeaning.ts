import { editDistance } from './editDistance'
import { readEnglish, type EnglishClues, type Person } from './english'
import { activeGroups, ADJECTIVES_BEFORE, ADVERBS, baseForms, findOccurrences, parse, rawWords, shareBase, singulars, toTokens, undiminished, type Item, type ObjectPerson, type Occurrence, type Reading } from './portugueseParse'
import { synonymGroups } from './portugueseSynonyms'
import { participleOf, readVerb, type VerbReading, type VerbTense } from './portugueseVerbs'

/**
 * Corretor da resposta em português: aceita a mesma ideia dita de outro jeito e recusa o que muda o sentido.
 *
 * A referência é sempre a frase em inglês. O gabarito é uma tradução possível; a resposta é outra. As duas passam
 * por `parse` e são comparadas pelo que decide o sentido: quem faz, quem recebe, o verbo com o tempo dele, a
 * negação, a posse, a quantidade e as palavras de conteúdo. Onde o inglês não distingue (cansado/cansada,
 * você/vocês, este/esse, ser/estar), o português também não é cobrado.
 *
 * Tudo roda no aparelho, sem internet e sem custo por resposta.
 */

export type MeaningChange =
  | { kind: 'negation'; missing: boolean }
  | { kind: 'person'; expected?: string; given?: string }
  | { kind: 'tense'; expected: string; given: string }
  | { kind: 'number'; expected: string; given: string }
  | { kind: 'owner'; expected?: string; given?: string }
  | { kind: 'word'; expected: string; given: string }
  | { kind: 'missing'; expected: string }
  | { kind: 'extra'; given: string }
  | { kind: 'order' }

export type MeaningVerdict = { kind: 'same' | 'typo' | 'different'; changes: MeaningChange[] }

type Context = { english: EnglishClues; groups: Set<number>; realWords: Set<string> | null; looseNumber: boolean; dated: boolean; collective: boolean }

const PERSON_NAMES: Record<Person, string> = { '1': 'eu', '2': 'você', '2p': 'vocês', '3m': 'ele', '3f': 'ela', '1p': 'nós', '3p': 'eles', it: 'isso' }
const OWNER_NAMES: Record<Person, string> = { '1': 'meu', '2': 'seu', '2p': 'de vocês', '3m': 'dele', '3f': 'dela', '1p': 'nosso', '3p': 'deles', it: 'dele' }

/** Nomes em que singular e plural se confundem entre as duas línguas: "shoes" é "sapato", "news" é "notícia". */
const LOOSE_NUMBER = new Set('calca oculos sapato cabelo noticia conselho informacao bagagem ferias tenis movel dever licao tarefa fim final aula cartao duvida pergunta roupa costa chave luz legume verdura fruta detalhe dado louca prato desculpa parabem saudade gente pessoa mala'.split(' '))
/** O gênero é a informação: "filhos" são "children", "filhas" são só as meninas. */
const GENDER_IS_MEANING = new Set('filho menino garoto tio neto sogro namorado cunhado sobrinho noivo'.split(' '))
const STATES = new Set('funcionar sentir doer morar viver usar ouvir ver escutar ir vir esperar residir procurar precisar necessitar querer desejar'.split(' '))
const MODALS = new Set(['poder', 'dever', 'querer', 'conseguir', 'ter', 'precisar', 'desejar', '§ter que', '§ter de'])

const words = (list: string) => new RegExp(`\\b(?:${list})\\b`)
const EN = {
  be: /\b(?:am|is|are|was|were|be|been|being)\b|'(?:m|s|re)\b|\b(?:isn't|aren't|wasn't|weren't)\b/,
  where: words('where|near|nearby|close|far|between|next to|behind|under|on|in|at|number|upstairs|downstairs|over there|here'),
  got: words('was|were|felt|got|get|gets|become|becomes|be|stay|stays|stayed|looks|look|looked'),
  thereIs: /\bthere (?:is|are|was|were|isn't|aren't|will be)\b|\b(?:is|are|was|were) there\b|\bthere's\b|\bany\b|\bleft\b|\bdo you have\b|\bnobody is\b/,
  usedTo: /\bused? to\b/,
  going: words('was|were'),
  future: /\bwill\b|'ll\b|\bgoing to\b|\bgonna\b|\bwon't\b|\b(?:am|is|are) \w+ing\b|'(?:m|re|s) \w+ing\b|\bsee you\b|\bshall\b/,
  conditional: /\bwould\b|'d\b|\bcould\b|\bshould\b|\bif\b|\bwish\b|\bmight\b|\bwas going to\b/,
  request: /\b(?:could|can|would|will|may|might|should|shall) (?:you|i|we)\b|\bwould like\b|'d like\b|\bwould love\b|\bwondering\b|\bshould\b|\bought to\b|\bmight\b|\bcould\b/,
  perfect: /\b(?:have|has|had)\b|'ve\b|'s been\b/,
  been: /\b(?:have|has|had) (?:\w+ )?been\b|'ve been\b|'s been\b/,
  whenIf: words('if|when|whenever|once|as soon as|until|after|before|while|case|unless|hope|want|need|sure|so that|let'),
  some: words('some|any|a few|a little|an|a|no|not'),
  it: /\bit\b|'s\b/,
  this: words('this|these|that|those'),
  that: words('that|those'),
  date: words('tomorrow|tonight|soon|later|next|at|on|in|when|if|once|after|before|until|by|today|weekend|back|never|always|minutes?|probably|right away|immediately'),
  progressive: /\b\w+ing\b/,
  monthOrDay: /\b(?:next|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day|january|february|april|june|july|august|september|october|november|december|on march|in march|in may)\b/,
  imperative: /^(?:please,? |sorry,? |yes,? |no,? |then,? |first,? )?(?:do not |don't |never |always |just )?(?:[a-z]+)\b/,
}

const PAST = new Set<VerbTense>(['pret', 'impf'])
const IMPERATIVE_FORMS = new Set<VerbTense>(['imp', 'subjp', 'inf'])

function tenseFits(expected: VerbReading, given: VerbReading, item: Item, other: Item, context: Context): boolean {
  const { english } = context
  const [a, b] = [expected.tense, given.tense]
  const ongoing = (one: Item, reading: VerbReading) => Boolean(one.progressive) || reading.lemma.startsWith('§estar')
  if (ongoing(item, expected) !== ongoing(other, given) && !(expected.lemma.startsWith('§estar') || given.lemma.startsWith('§estar'))) {
    const loose = STATES.has(expected.lemma) || STATES.has(given.lemma) || !english.has(EN.progressive) || english.has(EN.been)
    // "I work" não é "estou trabalhando": só passa em verbo de estado ("moro"/"estou morando") ou quando o inglês também aceita os dois.
    if (!loose || (!STATES.has(expected.lemma) && !STATES.has(given.lemma) && !english.has(EN.been) && !english.has(EN.future))) return false
  }
  if (a === b) return true
  const pair = (one: VerbTense, two: VerbTense) => (a === one && b === two) || (a === two && b === one)
  if (PAST.has(a) && PAST.has(b)) return !english.has(EN.usedTo) && !(english.has(EN.going) && english.has(/\b(?:was|were) \w+ing\b/))
  // "Te ligo amanhã" promete o mesmo que "vou te ligar amanhã". Sem data nem primeira pessoa, "faz" não é "vai fazer".
  if (pair('fut', 'pres') && MODALS.has(expected.lemma) && MODALS.has(given.lemma) && expected.lemma === 'dever') return true
  if (pair('fut', 'pres') && expected.lemma === 'ser' && given.lemma === 'ser') return english.has(EN.monthOrDay)
  if (pair('fut', 'pres')) return english.has(EN.future) && (context.dated || expected.person === '1s' || expected.person === '1p')
  // "Explicar por que" solto não é "vou explicar por que": "let me" pede o verbo que oferece.
  if (pair('fut', 'subjf') && english.has(/^(?:please,? )?let me\b/)) return false
  if (pair('fut', 'subjp') || pair('fut', 'subjf')) return english.has(EN.whenIf) || english.has(/\bmight\b|\bmay\b/)
  if (pair('cond', 'impf')) return english.has(EN.conditional)
  if (pair('cond', 'pres') || (pair('impf', 'pres') && MODALS.has(expected.lemma))) {
    // "Gostaria de" vale por "quero", nunca por "gosto de".
    return english.has(EN.request) && [expected.lemma, given.lemma].every((lemma) => MODALS.has(lemma) || lemma === 'gostar') && !(expected.lemma === 'gostar' && given.lemma === 'gostar')
  }
  if (pair('subjp', 'pres') && expected.lemma === 'poder' && given.lemma === 'poder') return english.has(/\bcan\b/)
  if (pair('imp', 'subjp')) return true
  if ((pair('imp', 'pres') || pair('subjp', 'pres')) && !other.subject && !item.subject) return expected.person !== '1s' && given.person !== '1s' && (a === 'imp' || a === 'subjp')
  if (pair('subjf', 'pres') || pair('subjf', 'inf') || pair('subjf', 'subjp') || pair('subjp', 'inf')) return english.has(EN.whenIf)
  if (pair('perf', 'pres') || pair('perf', 'pret')) return english.has(EN.been) || (english.has(EN.perfect) && pair('perf', 'pret'))
  if (pair('plup', 'pret') || pair('plup', 'impf')) return english.has(/\bhad\b|'d\b|\bbefore\b|\bafter\b|\b(?:that|which|who|realized|knew|thought|said|sworn) (?:i|you|he|she|we|they)\b|\bsworn\b/)
  if (pair('subji', 'impf') || pair('subji', 'cond')) return english.has(EN.conditional)
  if (pair('inf', 'ger')) return true
  // "Depois que eu caí" / "depois de cair", "embora eu goste" / "apesar de gostar".
  if (pair('inf', 'pret') || pair('inf', 'subjp') || pair('inf', 'subjf')) return english.has(/\b(?:after|before|although|though|despite)\b/)
  if (IMPERATIVE_FORMS.has(a) && IMPERATIVE_FORMS.has(b)) return !item.subject && !other.subject
  return false
}

/** Quem o inglês põe fazendo a ação: "let me know if you need" fala de "me", mas quem precisa é "you". */
const SUBJECTS: Partial<Record<Person, RegExp>> = { '1': /\bi\b|\blet me (?!know\b)|\b(?:help|for|to) me\b|\bmy\b|\bmine\b/, '3m': words('he|him|his'), '3f': words('she|her|hers') }
const IT_DOES = /(?:^|[,;.] ?|\b(?:if|when|that|because|but|and|where|how|what|is|does|did|will|was|think|hope|believe|say|says|said|sure) )(?:it|this|these|those|that)\b/

function namesDoer(subject: Person, english: EnglishClues): boolean {
  const doer = SUBJECTS[subject]
  if (subject === '3m' || subject === '3f') return english.has(doer!) || english.has(IT_DOES)
  return english.persons.has(subject) && (!doer || english.has(doer))
}

const SINGULAR_YOU: Person[] = ['2', '3m', '3f', 'it']

/** Quem faz a ação, pelo pronome ou, sem ele, pela terminação do verbo. */
function personsOf(item: Item, reading: VerbReading): Set<Person> | null {
  if (item.subject) return new Set([item.subject])
  switch (reading.person) {
    case '1s': return new Set(['1'])
    case '2s': return new Set(['2'])
    case '3s': return new Set(SINGULAR_YOU)
    case '1p': return new Set(['1p'])
    case '3p': return new Set(['2p', '3p'])
    default: return null
  }
}

function personFits(expected: Item, expectedReading: VerbReading, given: Item, givenReading: VerbReading, context: Context): boolean {
  const { persons } = context.english
  if (!expectedReading.person && !givenReading.person) return !given.subject || (expected.subject ? given.subject === expected.subject : namesDoer(given.subject, context.english))
  const left = personsOf(expected, expectedReading)
  const right = personsOf(given, givenReading)
  if (!left || !right) return true
  // Verbo que não combina com o próprio sujeito ("você preciso") só passa se o sujeito for o mesmo dos dois lados.
  if (given.subject) {
    const natural = personsOf({ ...given, subject: undefined }, givenReading)
    const colloquial = given.subject === '2' || given.subject === '1p' || (given.subject === '3p' && givenReading.person === '3s' && !expected.subject)
    if (natural && !natural.has(given.subject) && !(colloquial && givenReading.person === '3s')) return false
    // "Pode me trazer água?" e "Você pode me trazer água?" traduzem o mesmo "Can I have some water?".
    if (!expected.subject && given.subject === '2' && left.has('2') && context.english.has(/^(?:can|could|may) i (?:have|get)\b/)) return true
    if (!expected.subject && given.subject === '1' && expectedReading.lemma === 'poder' && /\b(?:could|can|would|will) you\b/.test(context.english.text) && !/\b(?:could|can|may) i\b/.test(context.english.text)) return false
    if (!expected.subject && (given.subject === '3m' || given.subject === '3f') && context.english.has(/\b(?:jeans|pants|glasses|shorts|scissors|trousers)\b/)) return true
    if (!expected.subject) {
      // "Se precisar mudar" deixa a pessoa no ar; quem diz "se eu precisar" ou "ela estava" precisa ter o inglês do lado.
      if (!namesDoer(given.subject, context.english)) return false
      if (given.subject === '1p' && left.has('1p')) return true
    }
  }
  if ([...left].some((person) => right.has(person))) return true
  // O inglês usa a mesma palavra: "you" é você ou vocês, "they" é eles ou elas.
  if (persons.has('2') && !persons.has('3p') && (left.has('2') || left.has('2p')) && (right.has('2') || right.has('2p'))) { context.looseNumber = true; return true }
  if (!expected.subject && !given.subject && left.has('3p') !== right.has('3p') && (expectedReading.lemma === 'haver' || context.collective)) return true
  return false
}

function sameLemma(expected: Item, left: VerbReading, right: VerbReading, context: Context): boolean {
  if (left.lemma === right.lemma) return true
  const { english, groups } = context
  const be = (lemma: string) => lemma === 'ser' || lemma === 'estar'
  if (be(left.lemma) && be(right.lemma)) return english.has(EN.be) || english.has(EN.got)
  if ((be(left.lemma) || left.lemma === 'ficar') && (be(right.lemma) || right.lemma === 'ficar')) return (english.has(EN.be) && english.has(EN.where)) || english.has(EN.got)
  return synonymShared(left.lemma, right.lemma, groups)
}

const memberIndex = new Map<string, Set<number>>()
let indexed = false
function indexMembers() {
  indexed = true
  synonymGroups().forEach((group, index) => {
    for (const member of group.members) {
      const list = rawWords(member).filter((word) => word !== ',').map((word) => word.replace('@', ''))
      const withoutPronouns = list.some((word) => readVerb(word).some((reading) => reading.tense === 'inf')) ? list.filter((word) => !/^(me|te|se|lhe|lhes)$/.test(word)) : list
      for (const form of list.length === 1 ? [...baseForms(list[0]), `§${list[0]}`] : [`§${withoutPronouns.join(' ')}`]) {
        const set = memberIndex.get(form) ?? new Set<number>()
        set.add(index)
        memberIndex.set(form, set)
      }
    }
  })
}

/** Duas palavras soltas no mesmo grupo, ou uma palavra e uma expressão já reduzida ao grupo ("§12"). */
function synonymShared(left: string, right: string, groups: Set<number>): boolean {
  if (!indexed) indexMembers()
  const groupsOf = (word: string): number[] => {
    if (word.startsWith('§')) return [...(memberIndex.get(word) ?? [])]
    return [...baseForms(word)].flatMap((form) => [...(memberIndex.get(form) ?? [])])
  }
  const other = new Set(groupsOf(right))
  return groupsOf(left).some((group) => groups.has(group) && other.has(group))
}

const isPlural = (word: string) => singulars(word).length > 1 || (singulars(word)[0] !== word)

type Match = { ok: boolean; typo?: boolean; change?: MeaningChange }
const NO: Match = { ok: false }
const YES: Match = { ok: true }

function allowedTypos(word: string) {
  if (/\d/.test(word) || word.startsWith('@') || word.startsWith('§')) return 0
  return word.length < 5 ? 0 : word.length < 8 ? 1 : 2
}

function isKnownWord(word: string, context: Context) {
  if (readVerb(word).length || ADVERBS.has(word)) return true
  if (!indexed) indexMembers()
  if (memberIndex.has(word)) return true
  if (!context.realWords) return false
  const small = undiminished(word)
  return context.realWords.has(word) || Boolean(small && context.realWords.has(small))
}

function matchWords(expected: Item, given: Item, context: Context): Match {
  const { english, groups } = context
  const [left, right] = [expected.text, given.text]
  if (left === right) {
    if (!expected.verbs.length && !given.verbs.length) return YES
    const sameForm = (one: VerbReading, two: VerbReading) => one.lemma === two.lemma && one.tense === two.tense && one.person === two.person
    if (expected.verbs.some((one) => given.verbs.some((two) => sameForm(one, two)))) {
      if (!expected.subject && !given.subject) return YES
      if (expected.verbs.some((one) => given.verbs.some((two) => sameForm(one, two) && personFits(expected, one, given, two, context)))) return YES
      return { ok: false, change: { kind: 'person', expected: expected.subject && PERSON_NAMES[expected.subject], given: given.subject && PERSON_NAMES[given.subject] } }
    }
  }
  if ((left === 'avo' && /^avo[hf]$/.test(right)) || (right === 'avo' && /^avo[hf]$/.test(left))) return YES
  if (/^avo[hf]$/.test(left) && /^avo[hf]$/.test(right)) return NO

  // Verbos: mesmo verbo (ou sinônimo que o inglês permite), mesmo tempo, mesma pessoa.
  if (expected.verbs.length && given.verbs.length) {
    let change: MeaningChange | undefined
    for (const one of expected.verbs) {
      for (const two of given.verbs) {
        if (!sameLemma(expected, one, two, context)) continue
        const person = personFits(expected, one, given, two, context)
        const tense = tenseFits(one, two, expected, given, context)
        if (person && tense) return YES
        if (one.tense === 'part' && two.tense === 'part') return YES
// Se alguma leitura do verbo combina na pessoa, o que mudou foi o tempo.
        if (person) change = { kind: 'tense', expected: left, given: right }
        else change ??= { kind: 'person', expected: PERSON_NAMES[expected.subject ?? [...(personsOf(expected, one) ?? [])][0]], given: PERSON_NAMES[given.subject ?? [...(personsOf(given, two) ?? [])][0]] }
      }
    }
    if (change && !left.startsWith('§')) return { ok: false, change }
    if (change) return { ok: false, change }
  }

  if (expected.chained !== given.chained && left === right) return NO
  if (expected.chained && given.chained && left === right) return NO
  const related = shareBase(left, right)
  // Palavra com sujeito é verbo, e verbo já foi comparado acima.
  if ((expected.subject && expected.verbs.length) || (given.subject && given.verbs.length)) return NO
  const synonyms = !related && synonymShared(left, right, groups)
  if (related || synonyms) {
    if (left.startsWith('§') || right.startsWith('§')) return YES
    if (isPlural(left) !== isPlural(right)) {
      const loose = context.looseNumber || [...baseForms(left), ...baseForms(right)].some((form) => LOOSE_NUMBER.has(form)) || english.has(/\bany\b/)
      if (!loose) return { ok: false, change: { kind: 'number', expected: left, given: right } }
    }
    if (related) {
      const feminine = (word: string) => /as?$/.test(word)
      if (feminine(left) !== feminine(right) && [...baseForms(left)].some((form) => GENDER_IS_MEANING.has(form))) return NO
    }
    return YES
  }

  const allowed = Math.min(allowedTypos(left), allowedTypos(right))
  if (allowed > 0 && editDistance(left, right) <= allowed && !isKnownWord(right, context)) return { ok: true, typo: true }
  // Verbo conjugado com erro de digitação: a comparação é com a forma escrita, não com o sinônimo.
  return NO
}

const PREP_FIELDS: Array<[string[], RegExp]> = [
  [['de'], words('from|of|about|off')],
  [['para', 'a'], words('to|for')],
  [['com'], words('with')],
]

/** Preposição que muda o sentido ("de São Paulo" / "para São Paulo", "com ela" / "dela"). O resto é só costume. */
function prepositionsClash(expected: Item, given: Item, english: EnglishClues): boolean {
  const [a, b] = [expected.prep, given.prep]
  if (a === b) return false
  // Duas vezes a mesma expressão ("com fome", "de ônibus") já chegou aqui reduzida, sem preposição.
  const field = (prep: string | undefined) => PREP_FIELDS.findIndex(([preps]) => prep !== undefined && preps.includes(prep))
  const [one, two] = [field(a), field(b)]
  if (a === 'com' && expected.text.startsWith('@')) return english.has(words('with'))
  // "Perderam por dois pontos" é a diferença do placar; "perderam dois pontos" é outra coisa.
  if ((a === 'por' || b === 'por') && (!a || !b)) return english.has(/\bby (?:\w+ )?(?:points?|goals?|votes?|percent|\d+%?)\b/)
  if (!a || !b) return false
  if (one !== -1 && two !== -1 && english.has(PREP_FIELDS[one][1])) return true
  const pair = [a, b].sort().join(' ')
  if (pair === 'com em') return !english.has(/\bpay(?:ing)?\b/)
  if (pair === 'de em') return english.has(/\bfrom\b(?! home)/)
  if (pair === 'em para') return !english.has(words('to|for|into|by|until|toward|towards'))
  return !INTERCHANGEABLE.has(pair)
}

/** Preposições que o português troca sem mudar a ideia: "ir a/para", "chegar em/a", "por/em dois dias". */
const INTERCHANGEABLE = new Set(['com por', 'a para', 'a em', 'em por', 'a por', 'a de', 'de por', 'para por'])

function matchItem(expected: Item, given: Item, context: Context): Match {
  const { english } = context
  // "isso", "ele" e "o" são o mesmo "it".
  const pointer = (text: string) => /^@(isso|aquilo|3m|3f)$/.test(text)
  let base = matchWords(expected, given, context)
  if (!base.ok && pointer(expected.text) && pointer(given.text) && english.has(EN.it) && !english.has(EN.this) && !english.persons.has('3m') && !english.persons.has('3f')) base = YES
  if (!base.ok && pointer(expected.text) && pointer(given.text) && english.has(EN.that) && !/3/.test(expected.text + given.text)) base = YES
  if (!base.ok && /^@(2|2p)$/.test(expected.text) && /^@(2|2p)$/.test(given.text)) base = YES
  if (!base.ok && /^@de/.test(expected.text) && /^@de/.test(given.text) && ownersFit(expected.text.slice(3) as Person, given.text.slice(3) as Person, english)) base = YES
  if (!base.ok) return base
  if (Boolean(expected.negated) !== Boolean(given.negated)) return { ok: false, change: { kind: 'negation', missing: Boolean(expected.negated) } }
  if ((expected.conj === 'ou') !== (given.conj === 'ou')) return { ok: false, change: { kind: 'word', expected: expected.conj ?? 'e', given: given.conj ?? 'e' } }
  if (prepositionsClash(expected, given, english)) return { ok: false, change: { kind: 'word', expected: `${expected.prep ?? ''} ${expected.text}`.trim(), given: `${given.prep ?? ''} ${given.text}`.trim() } }
  if (expected.demonstrative !== given.demonstrative) {
    const both = expected.demonstrative && given.demonstrative
    if (both ? !english.has(EN.that) : english.has(EN.this) || !english.has(/\bthe\b|\bit\b/)) return { ok: false, change: { kind: 'word', expected: expected.demonstrative ?? expected.text, given: given.demonstrative ?? given.text } }
  }
  if (expected.verbs.length === 0 && expected.subject !== given.subject && expected.subject && given.subject) return { ok: false, change: { kind: 'person', expected: PERSON_NAMES[expected.subject], given: PERSON_NAMES[given.subject] } }
  return base
}

function ownersFit(expected: Person, given: Person, english: EnglishClues): boolean {
  if (expected === given) return true
  const you = (person: Person) => person === '2' || person === '2p'
  if (you(expected) && you(given)) return true
  // "seu" também é "dele/dela" quando o inglês não fala com "you".
  if (you(given) && !english.persons.has('2') && !english.possessives.has('2')) return expected !== '1' && expected !== '1p'
  if (you(expected) && !english.possessives.has('2')) return english.possessives.has(given)
  return false
}

function compareOwners(expected: Reading, given: Reading, english: EnglishClues): MeaningChange | null {
  const list = (reading: Reading) => reading.items.filter((item) => item.owner).map((item) => item.owner!)
  const [left, right] = [list(expected), list(given)]
  let cursor = 0
  for (const owner of right) {
    const at = left.findIndex((candidate, index) => index >= cursor && ownersFit(candidate, owner, english))
    if (at >= 0) {
      const skipped = left.slice(cursor, at).find((candidate) => !omissible(candidate, english))
      if (skipped) return { kind: 'owner', expected: OWNER_NAMES[skipped] }
      cursor = at + 1
      continue
    }
    // O gabarito deixou a posse subentendida ("machuquei o pé") e o inglês diz de quem é.
    if (cursor >= left.length && (english.possessives.has(owner) || (owner === '2' && !english.persons.has('2') && (['3m', '3f', '3p', 'it'] as const).some((other) => english.possessives.has(other))))) continue
    return { kind: 'owner', expected: left[cursor] && OWNER_NAMES[left[cursor]], given: OWNER_NAMES[owner] }
  }
  const missing = left.slice(cursor).find((owner) => !omissible(owner, english))
  return missing ? { kind: 'owner', expected: OWNER_NAMES[missing] } : null
}

/** "Perdi as chaves" já diz que são minhas: em português a posse de quem fala cai com naturalidade. */
const omissible = (owner: Person, english: EnglishClues) => owner === '1' && english.has(/^(?:sorry,? |yes,? |no,? )?i(?:'\w+)? \w+/) && !english.has(/\b(?:is|am|are|like|love) my\b/)

function compareObjects(expected: Reading, given: Reading, english: EnglishClues): MeaningChange | null {
  const third = (person: ObjectPerson) => person === '3m' || person === '3f' || person === 'it' || person === 'lo' || person === 'la'
  const same = (left: ObjectPerson, right: ObjectPerson) => left === right || (left === 'lo' && right === '3m') || (left === '3m' && right === 'lo') || (left === 'la' && right === '3f') || (left === '3f' && right === 'la')
  const name = (person: ObjectPerson) => PERSON_NAMES[person === 'lo' ? '3m' : person === 'la' ? '3f' : person]
  const right = [...given.objects]
  for (const person of expected.objects) {
    let at = right.findIndex((other) => same(person, other))
    if (at < 0 && (person === '2' || person === '2p')) at = right.findIndex((other) => other === '2' || other === '2p' || ((other === 'lo' || other === 'la') && !english.persons.has('3m') && !english.persons.has('3f') && !english.persons.has('it')))
    if (at < 0 && third(person)) at = right.findIndex((other) => (third(other) && english.persons.has('it') && !english.persons.has('3m') && !english.persons.has('3f')) || (other === '2' && !english.persons.has('2')))
    if (at < 0 && person === '3p') at = right.findIndex((other) => other === '3m' || other === '3f')
    if (at < 0) {
      if (third(person) && english.persons.has('it') && !english.persons.has('3m') && !english.persons.has('3f')) continue
      const self = person === '1' && right.length === 0 && given.reflexives > expected.reflexives
      if (self) continue
      return { kind: 'person', expected: name(person), given: right[0] && name(right[0]) }
    }
    right.splice(at, 1)
  }
  for (const person of right) {
    if (third(person) && english.persons.has('it')) continue
    if (person === '2' && english.has(/^(?:have|enjoy|see|talk|good|hello|hi|nice)\b/)) continue
    if ((person === '2' || person === '2p') && english.has(/\b(?:send|give|tell|show|bring|call|help|ask|text|email|buy|get|lend|pay|offer|write|remind|to|for|with|let) you\b/)) continue
    if (person === '2' && english.has(/\bintroduce|\bpresent\b|\bshow\b/) && english.persons.has('1')) continue
    if (person === '1' && english.has(/\b(?:he|she|they) (?:asked|asks|said|told|wrote|says)\b/)) continue
    if (person === '1' && english.has(/\b(?:let me|call|tell|give|bring|send|help|show|get|can i|could i|may i)\b/) && english.persons.has('1')) continue
    if (person === '1' && english.has(/^(?:excuse me|sorry|wait|hold|one moment|the bill|give|bring|call|tell)/)) continue
    return { kind: 'person', given: name(person) }
  }
  return null
}

const adverbName = (item: Item) => item.text

function sameAdverb(expected: Item, given: Item, context: Context) {
  if (expected.text === given.text) return true
  return synonymShared(expected.text, given.text, context.groups)
}

/** Advérbio que o inglês deixa implícito, ou que o português acrescenta por costume. */
function looseAdverb(item: Item, context: Context, added: boolean) {
  const { english } = context
  const like = (list: string) => list.split(' ').some((word) => item.text === word || synonymShared(item.text, word, context.groups))
  if (item.text === 'ai') return added
  // "Já não estou pronto" é ter deixado de estar: não serve para "not … yet" nem para "still".
  if (item.text === 'ja' && english.has(/\bstill\b|(?:\bnot\b|n't\b|\bnobody\b|\bno one\b|\bnever\b).*\byet\b/)) return false
  if (item.text === 'ja') return english.has(/\bever\b|\balready\b|\byet\b|\bright back\b/) || (english.has(EN.perfect) && !added)
  if (['aqui', 'ali', 'la'].includes(item.text)) return english.has(EN.thereIs) || english.has(/\bthere\b/) && !english.has(/\bover there\b/) && added === false && english.has(/\bthere (?:is|are)\b/)
  if (like('favor')) return english.has(/\bcan\b|\bcould\b|\bwould\b|\bmay\b|\bplease\b|\bthank/) && added
  if (like('ainda')) return english.has(/\byet\b|\bstill\b|\b(?:is|are|was|were|any|there's)\b.*\bleft\b/)
  if (like('normalmente')) return !added && english.has(/\bused to\b/)
  return false
}

function droppable(item: Item, context: Context): boolean {
  const { english } = context
  if (item.negated || (item.subject && item.verbs.length)) return false
  if (item.text === 'como') return english.has(/\bhow to\b/)
  if (item.verbs.some((reading) => ['ter', 'haver', 'existir'].includes(reading.lemma) && reading.tense === 'pres' && reading.person)) return english.has(/^(?:are|is) there\b/)
  if (['algum', 'alguma', 'alguns', 'algumas', 'pouco', 'umpouco'].includes(item.text)) return english.has(/\bsome\b|\bany\b|\bis there an?\b/)
  // "Faz sentido?", "se não funcionar": o "that" que faz a ação some em português.
  if (item.text === '@isso' && !item.prep && english.has(/\b(?:that|this|it)(?:'s| (?:is|was|does|did|will|would|makes?|sounds?|looks?|helps?|works?|seems?|takes?|costs?|hurts?|means?|happen(?:s|ed)|has|had|can|could|should|might|may))\b/)) return true
  if (item.text === '@isso' && english.has(/^(?:no, |yes, )?(?:(?:that|this|it)\b|(?:he|she)(?: is|'s) (?:my|your|his|her|our|their)\b)/)) return true
  if (item.text === '@isso' || item.text === '@3m' || item.text === '@3f') return english.has(EN.it) || (english.persons.has('it') && english.has(/\bit\b/))
  if (['hora', 'horas', 'dia', 'numero', 'rua'].includes(item.text)) return !english.has(/\bhours?\b|\bdays?\b/) && english.has(/\bat\b|\bon\b|\bnumber\b|\buntil\b|\bby\b|\bam\b|\bpm\b|\bo'clock\b|\d/)
  if (item.text === 'nenhum' || item.text === 'nenhuma') return english.has(/\bno\b|\bnot\b|n't\b|\bany\b|\bnever\b|\bwithout\b|\bnothing\b|\bnobody\b/)
  if (item.text === 'feira') return true
  // Palavras que o português acrescenta sem dizer nada novo: "cinco anos de idade", "da cor azul", "Rio de Janeiro".
  if (item.text === 'idade') return english.has(/\byears? old\b/)
  if (item.text === 'cor' && item.prep === 'de') return !english.has(/\bcolou?r/)
  if (item.text === 'janeiro' && item.prep === 'de') return english.has(/\brio\b/)
  if (item.text === 'quem' && item.prep) return !english.has(/^who|\bwho\b/)
  if (item.text === 'sobre' || item.text === 'respeito') return english.has(/\babout (?:it|that|this)\b/)
  if (item.text === 'todo' || item.text === 'proprio') return english.has(/\ball\b|\bown\b/)
  return false
}

type Op = { expected?: number; given?: number; match?: Match }

/** Alinhamento palavra a palavra; a saída diz o que faltou, o que sobrou e o que foi trocado. */
function align(size: number, other: number, match: (row: number, column: number) => Match): Op[] {
  const cost: number[][] = Array.from({ length: size + 1 }, (_, row) => Array.from({ length: other + 1 }, (__, column) => (row === 0 ? column : column === 0 ? row : 0)))
  for (let row = 1; row <= size; row += 1) {
    for (let column = 1; column <= other; column += 1) {
      const pair = match(row - 1, column - 1)
      cost[row][column] = Math.min(cost[row - 1][column] + 1, cost[row][column - 1] + 1, cost[row - 1][column - 1] + (pair.ok ? 0 : pair.change ? 0.9 : 1.1))
    }
  }
  const ops: Op[] = []
  let row = size
  let column = other
  while (row > 0 || column > 0) {
    if (row > 0 && column > 0) {
      const pair = match(row - 1, column - 1)
      if (Math.abs(cost[row][column] - (cost[row - 1][column - 1] + (pair.ok ? 0 : pair.change ? 0.9 : 1.1))) < 1e-9) { ops.push({ expected: row - 1, given: column - 1, match: pair }); row -= 1; column -= 1; continue }
    }
    if (row > 0 && Math.abs(cost[row][column] - (cost[row - 1][column] + 1)) < 1e-9) { ops.push({ expected: row - 1 }); row -= 1; continue }
    ops.push({ given: column - 1 }); column -= 1
  }
  return ops.reverse()
}

const isMovable = (items: Item[], from: number, to: number) => {
  const block = items.slice(from, to)
  const first = block[0]
  // "português e inglês" = "inglês e português".
  if (block.length === 1 && [first, items[to]].some((item) => item?.conj === 'e') && !first.verbs.some((reading) => reading.person) && !(items[to]?.verbs.some((reading) => reading.person))) return true
  if (/^§?(se|quando|enquanto|depois|antes|porque|caso|ate|desde|assim que)$/.test(first.text)) return true
  if (block.some((item) => item.verbs.some((reading) => reading.person && reading.tense !== 'imp') && !/[oa]s?$/.test(item.text) && item.text !== 'casa')) return false
  if (/^(onde|quando|como|quem|quanto|quantos|quantas|qual|oque|que)$/.test(first.text)) return true
  if (first.prep && first.prep !== 'de') return true
  if (first.prep === 'de' && items[from - 1]?.verbs.length) return true
  if (/^\d/.test(first.text) || /^(segunda|terca|quarta|quinta|sexta|sabado|domingo)s?$/.test(first.text)) return true
  if (block.length === 1 && ADJECTIVES_BEFORE.has([...baseForms(first.text)].find((form) => ADJECTIVES_BEFORE.has(form)) ?? '')) return true
  return false
}

function compare(expected: Reading, given: Reading, context: Context): MeaningVerdict {
  const { english } = context
  const changes: MeaningChange[] = []
  let typo = false

  const matches = new Map<number, Match>()
  const E = expected.items
  const G = given.items
  const match = (row: number, column: number) => {
    const key = row * 1000 + column
    let result = matches.get(key)
    if (!result) { result = matchItem(E[row], G[column], context); matches.set(key, result) }
    return result
  }

  let ops = align(E.length, G.length, match)
  const failed = (list: Op[]) => list.filter((op) => (op.match ? !op.match.ok : op.expected !== undefined ? !droppable(E[op.expected], context) : !droppable(G[op.given!], context)))
  if (failed(ops).length) {
    // Mesmas palavras em outra ordem: vale quando um pedaço que pode mudar de lugar explica a diferença.
    const reordered = tryMovingOneBlock(E, G, match, context)
    if (reordered) ops = reordered
  }

  for (const op of ops) {
    if (op.match) {
      if (op.match.ok) { if (op.match.typo) typo = true; continue }
      changes.push(op.match.change ?? { kind: 'word', expected: E[op.expected!].text, given: G[op.given!].text })
    } else if (op.expected !== undefined) {
      if (!droppable(E[op.expected], context)) changes.push(E[op.expected].text === 'nao' ? { kind: 'negation', missing: true } : { kind: 'missing', expected: E[op.expected].text })
    } else if (!droppable(G[op.given!], context)) changes.push(G[op.given!].text === 'nao' ? { kind: 'negation', missing: false } : { kind: 'extra', given: G[op.given!].text })
  }

  // "está lenta" e "está devagar": a mesma ideia ora vem como adjetivo, ora como advérbio.
  const settles = (kind: 'missing' | 'extra', adverb: Item) => {
    const at = changes.findIndex((change) => (change.kind === 'missing' && kind === 'missing' && synonymShared(change.expected, adverb.text, context.groups)) || (change.kind === 'extra' && kind === 'extra' && synonymShared(change.given, adverb.text, context.groups)))
    if (at >= 0) changes.splice(at, 1)
    return at >= 0
  }
  // "Transfiro hoje e chega amanhã" não é "transfiro amanhã e chega hoje".
  const dated = (list: Item[]) => list.filter((adverb) => /^(?:hoje|amanha|ontem|agora|depois|antes)$/.test(adverb.text))
  const [datesHere, datesThere] = [dated(expected.adverbs), dated(given.adverbs)]
  if (datesHere.length > 1 && datesHere.some((one) => datesHere.some((two) => two !== one && two.text !== one.text && datesThere.some((other) => other.text === one.text && other.host === two.host && other.host !== one.host)))) changes.push({ kind: 'order' })
  const left = [...expected.adverbs]
  for (const adverb of given.adverbs) {
    const at = left.findIndex((candidate) => sameAdverb(candidate, adverb, context))
    if (at >= 0) left.splice(at, 1)
    else if (!looseAdverb(adverb, context, true) && !settles('missing', adverb)) changes.push({ kind: 'extra', given: adverbName(adverb) })
  }
  for (const adverb of left) if (!looseAdverb(adverb, context, false) && !settles('extra', adverb)) changes.push({ kind: 'missing', expected: adverbName(adverb) })

  const owners = compareOwners(expected, given, english)
  if (owners) changes.push(owners)
  const objects = compareObjects(expected, given, english)
  if (objects) changes.push(objects)

  return { kind: changes.length ? 'different' : typo ? 'typo' : 'same', changes }
}

function tryMovingOneBlock(E: Item[], G: Item[], match: (row: number, column: number) => Match, context: Context): Op[] | null {
  const keptE = E.map((_, index) => index).filter((index) => !droppable(E[index], context) || G.some((__, column) => match(index, column).ok))
  const keptG = G.map((_, index) => index).filter((index) => !droppable(G[index], context) || E.some((__, row) => match(row, index).ok))
  if (keptE.length !== keptG.length || keptE.length < 2 || keptE.length > 24) return null
  const size = keptG.length
  const movableItems = keptG.map((index) => G[index])
  const asOps = (order: number[]) => order.map((column, index) => ({ expected: keptE[index], given: column, match: match(keptE[index], column) }))
  // "Quem é aquele homem?" = "Aquele homem é quem?": em volta do "é" os dois lados trocam de lugar.
  const being = keptG.filter((index) => G[index].verbs.some((reading) => reading.lemma === 'ser' && reading.person))
  if (being.length === 1 && !G.some((item) => /^(mais|menos|melhor|pior|maior|menor)$/.test(item.text))) {
    const at = keptG.indexOf(being[0])
    const order = [...keptG.slice(at + 1), being[0], ...keptG.slice(0, at)]
    if (order.every((column, index) => match(keptE[index], column).ok)) return asOps(order)
  }
  for (let from = 0; from < size - 1; from += 1) {
    for (let middle = from + 1; middle < size; middle += 1) {
      for (let to = middle + 1; to <= size; to += 1) {
        if (!isMovable(movableItems, from, middle) && !isMovable(movableItems, middle, to)) continue
        const order = [...keptG.slice(0, from), ...keptG.slice(middle, to), ...keptG.slice(from, middle), ...keptG.slice(to)]
        if (order.every((column, index) => match(keptE[index], column).ok)) return asOps(order)
      }
    }
  }
  return null
}

const MAX_ATTEMPTS = 48
const RANK = { same: 0, typo: 1, different: 2 } as const
const better = (one: MeaningVerdict, two: MeaningVerdict | null) => !two || RANK[one.kind] < RANK[two.kind] || (one.kind === two.kind && one.changes.length < two.changes.length)

/** As expressões que podem mudar de lugar ("hoje à noite") são sempre reduzidas; as outras, só quando os dois lados têm uma do mesmo grupo. */
function chooseOccurrences(all: Occurrence[], allowed: Set<number>, movable: Set<number>): Occurrence[] {
  const taken: Occurrence[] = []
  const overlaps = (one: Occurrence) => taken.some((other) => one.start < other.start + other.length && other.start < one.start + one.length)
  for (const occurrence of [...all].sort((one, two) => Number(allowed.has(two.group)) - Number(allowed.has(one.group)) || two.length - one.length)) {
    if (!allowed.has(occurrence.group) && !movable.has(occurrence.group)) continue
    if (!overlaps(occurrence)) taken.push(occurrence)
  }
  return taken
}

function* subsets(groups: number[]): Generator<Set<number>> {
  yield new Set()
  yield new Set(groups)
  for (const group of groups) yield new Set([group])
  for (let one = 0; one < groups.length; one += 1) for (let two = one + 1; two < groups.length; two += 1) yield new Set([groups[one], groups[two]])
}

/** Construções inteiras que dizem o mesmo com outra montagem: as duas frases passam para a mesma forma e são comparadas de novo. */
const REBUILDS: Array<[RegExp, RegExp, string]> = [
  [/\bmy birthday is\b/, /^(?:eu )?faco aniversario /, 'meu aniversario e# '],
  [/\byour birthday\b/, /voce faz aniversario/, 'e# seu aniversario'],
  [/\b(?:hurts?|hurting|aches?|aching|sore)\b|ache\b/, /^(?:eu )?(?:estou|to|sinto) (?:com )?(?:dor (?:de|em) (\w+)|(\w+) doendo)/, 'minha $1$2 doi'],
  [/\b(?:hurts?|hurting|aches?|aching|sore)\b|ache\b/, /^(ele|ela) (?:esta|ta) com (?:dor (?:de|em) (\w+)|(\w+) doendo)/, '$2$3 de$1 doi'],
  [/\b(?:hurts?|hurting|aches?|aching|sore)\b|ache\b/, /^doi (.+)$/, '$1 doi'],
  // "Há setenta quartos no hotel" = "O hotel tem setenta quartos".
  [/\b(?:has|have)\b/, /^(?:ha|tem|existem?) (.+) em ((?!casa)\w+)$/, '$2 tem $1'],
  [/\bthere (?:is|are)\b/, /^((?!eu|voce|ele|ela|nao|quem|oque)\w+) tem (.+)$/, 'tem $2 em $1'],
  [/\bnothing (?:we|i|you|they) can do\b/, /^(?:nohs |agente |eu )?nao (podemos|pode|posso|podem) fazer nada\b/, 'nao ha nada que $1 fazer'],
  [/\bnothing (?:we|i|you|they) can do\b/, /^nao (?:ha|tem) nada (?:que )?(?:agente possa|possamos)\b/, 'nao ha nada que podemos'],
  [/\bis it (?:ok|okay|all right|alright) if i\b|\bdo you mind if i\b/, /^(?:esta |ta )?(?:tudo bem|tem problema|tem algum problema|pode ser|voce se importa|se importa) (?:se )?eu /, 'posso '],
  [/\bavailable\b/, /\bque (?:tem|tiver|ha|houver|existe|existir)\b/, 'disponivel'],
  [/\blet me\b/, /^(?:eu )?vou (?=\w+r\b)/, 'deixe eu '],
  [/\b(?:it|this|that) is (?:my|your|his|her)\b|(?:it|that)'s (?:my|your|his|her)\b/, /\b(?:este |esta )?(\w+) e# (meu|minha|seu|sua|dele|dela)$/, 'e# $2 $1'],
  // O "não" repetido no fim da fala: "não sei não".
  [/\bnot\b|n't\b/, /\bnao ((?:\w+ )*\w{3,}) nao$/, 'nao $1'],
]

const POWER: Record<string, string> = { '1s': 'posso', '3s': 'pode', '1p': 'podemos', '3p': 'podem' }

/** "Talvez ela chegue" = "ela pode chegar". */
function maybeAsCan(words: string[]): string[] {
  const start = words[0] === 'talvez' ? 1 : words.slice(0, 3).join(' ') === 'pode ser que' ? 3 : 0
  if (!start) return words
  const rest = words.slice(start)
  const at = rest.slice(0, 4).findIndex((word) => readVerb(word).some((reading) => reading.tense === 'subjp'))
  if (at < 0) return words
  const reading = readVerb(rest[at]).find((one) => one.tense === 'subjp' && one.person !== '1s') ?? readVerb(rest[at])[0]
  return [...rest.slice(0, at), POWER[reading.person ?? '3s'] ?? 'pode', reading.lemma, ...rest.slice(at + 1)]
}

/** "Adiaram a reunião" = "a reunião foi adiada". */
function activeAsPassive(words: string[]): string[] {
  const at = words.slice(0, 3).findIndex((word) => readVerb(word).some((reading) => reading.person === '3p' && ['pret', 'subjf'].includes(reading.tense)))
  if (at < 0 || words.slice(0, at).some((word) => !/^(?:nao|nunca|ja|se)$/.test(word))) return words
  const reading = readVerb(words[at]).find((one) => one.person === '3p' && ['pret', 'subjf'].includes(one.tense))!
  const done = participleOf(reading.lemma)
  const rest = words.slice(at + 1)
  const stop = rest.findIndex((word) => /^(?:para|por|em|ontem|hoje|de)$/.test(word))
  const object = stop < 0 ? rest : rest.slice(0, stop)
  if (!done || !object.length || object.length > 3) return words
  const condition = words.slice(0, at).filter((word) => word === 'se')
  return [...condition, ...object, ...words.slice(0, at).filter((word) => word !== 'se'), reading.tense === 'pret' ? 'foi' : 'for', done, ...(stop < 0 ? [] : rest.slice(stop))]
}

const PASSIVE = /\b(?:is|are|was|were|been|be) (?:\w+ )?(?:\w+ed|\w+en|done|made|sold|sent|built|told|held|kept|left|lost|paid|found|cut|put|set)\b/

function rebuild(words: string[], english: string): string[] | null {
  const plain = words.at(-1) === ',' ? words.slice(0, -1) : words
  const before = plain.join(' ')
  let changed = /\b(?:may|might|maybe)\b/.test(english) ? maybeAsCan(plain) : plain
  if (PASSIVE.test(english)) changed = activeAsPassive(changed)
  const kept = changed.join(' ')
  const built = REBUILDS.reduce((text, [when, from, to]) => (when.test(english) ? text.replace(from, to) : text), kept)
  return built === before ? null : built.split(' ').flatMap((word) => (word === 'deele' ? 'dele' : word === 'deela' ? 'dela' : word)).filter(Boolean)
}

/** "Durmo oito horas" é quanto; "durmo às oito horas" é quando. */
const AT_CLOCK = /(?:^|\s)(?:às\s+(?:\d|duas|três|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|vinte)|as\s+[\p{L}\d]+\s+horas)(?![\p{L}])/iu
const HAS_CLOCK = /\b(?:at|by|until|till|from|to|around|about|before|after|since|between|o'clock|am|pm|noon|midnight)\b|[ap]\.m|\d:\d\d/

const CLAUSE = /(?:se|quando|enquanto|depois que|depois de|antes que|antes de|embora|apesar de|assim que|caso|sempre que|toda vez que)(?![\p{L}])/u
const CLAUSE_FIRST = new RegExp(`^(${CLAUSE.source}[^,;]+), ([^,;]+?)([.!?]*)$`, 'iu')

/** "Se a entrega chegar amanhã, eu aceito" = "eu aceito se a entrega chegar amanhã". */
const clauseLast = (phrase: string) => phrase.trim().replace(CLAUSE_FIRST, '$2 $1$3')

export function comparePortuguese(input: string, taught: string, englishPhrase: string, realWords: Set<string> | null = null): MeaningVerdict {
  if (AT_CLOCK.test(input) && !AT_CLOCK.test(taught) && !HAS_CLOCK.test(englishPhrase.toLowerCase())) return { kind: 'different', changes: [{ kind: 'extra', given: 'às' }] }
  const verdict = compareWritten(input, taught, englishPhrase, realWords)
  if (verdict.kind !== 'different') return verdict
  const [movedInput, movedTaught] = [clauseLast(input), clauseLast(taught)]
  if ((movedInput !== input.trim()) !== (movedTaught !== taught.trim())) {
    const moved = compareWritten(movedInput, movedTaught, englishPhrase, realWords)
    if (moved.kind !== 'different') return moved
  }
  const english = readEnglish(englishPhrase).text
  const [given, expected] = [rebuild(rawWords(input), english), rebuild(rawWords(taught), english)]
  if (!given && !expected) return verdict
  const again = compareWords(given ?? rawWords(input), expected ?? rawWords(taught), englishPhrase, realWords)
  return again.kind === 'different' ? verdict : again
}

function compareWritten(input: string, taught: string, englishPhrase: string, realWords: Set<string> | null): MeaningVerdict {
  const verdict = compareWords(rawWords(input), rawWords(taught), englishPhrase, realWords)
  // Quem escreve sem acento manda "e" no lugar de "é".
  const words = rawWords(input)
  if (verdict.kind === 'different' && words.includes('e') && !words.includes('e#') && rawWords(taught).includes('e#')) {
    const accented = compareWords(words.map((word) => (word === 'e' ? 'e#' : word)), rawWords(taught), englishPhrase, realWords)
    if (accented.kind !== 'different') return accented
  }
  return verdict
}

function compareWords(givenWords: string[], expectedWords: string[], englishPhrase: string, realWords: Set<string> | null): MeaningVerdict {
  const english = readEnglish(englishPhrase)
  const active = activeGroups(english)
  const all = synonymGroups()
  const movable = new Set(active.filter((group) => all[group].movable))
  const [expectedHits, givenHits] = [findOccurrences(expectedWords, active), findOccurrences(givenWords, active)]
  const longest = (hits: Occurrence[], group: number) => hits.filter((hit) => hit.group === group).reduce((size, hit) => Math.max(size, hit.length), 0)
  const shared = active
    .filter((group) => !movable.has(group))
    .map((group) => ({ group, left: longest(expectedHits, group), right: longest(givenHits, group) }))
    .filter(({ left, right }) => left > 0 && right > 0 && left + right > 2)
    .sort((one, two) => two.left + two.right - one.left - one.right)
    .slice(0, 8)
    .map(({ group }) => group)

  let best: MeaningVerdict | null = null
  let attempts = 0
  for (const chosen of subsets(shared)) {
    if (attempts >= MAX_ATTEMPTS) break
    attempts += 1
    const context: Context = { english, groups: new Set(active), realWords, looseNumber: false, dated: english.has(EN.date), collective: false }
    const expected = parse(toTokens(expectedWords, chooseOccurrences(expectedHits, chosen, movable), english), english)
    const given = parse(toTokens(givenWords, chooseOccurrences(givenHits, chosen, movable), english), english)
    if (!given.items.length && !given.adverbs.length) continue
    context.looseNumber = expected.items.some((item) => [...baseForms(item.text)].some((form) => LOOSE_NUMBER.has(form)))
    // "As pessoas são" e "o pessoal é": o verbo muda de número, o sentido não.
    context.collective = english.has(/\bpeople\b|\beveryone\b|\beverybody\b/) && [expected, given].some((reading) => reading.items.some((item) => /^§?(?:pessoal|gente|povo|quem|todo mundo)$/.test(item.text)))
    if (context.collective) context.looseNumber = true
    // "Estes sapatos custam" e "este sapato custa": o verbo acompanha o nome que muda de número.
    const [subjectHere, subjectThere] = [expected.items[0], given.items[0]]
    if (context.looseNumber && subjectHere && subjectThere && !subjectHere.verbs.length && !subjectThere.verbs.length && !subjectHere.prep && [...baseForms(subjectHere.text)].some((form) => LOOSE_NUMBER.has(form)) && (subjectHere.text.endsWith('s') !== subjectThere.text.endsWith('s') || [subjectHere.text, subjectThere.text].some((name) => name === 'tenis' || name === 'oculos'))) context.collective = true
    const verdict = compare(expected, given, context)
    if (better(verdict, best)) best = verdict
    if (best!.kind === 'same') break
  }
  return best ?? { kind: 'different', changes: [] }
}
