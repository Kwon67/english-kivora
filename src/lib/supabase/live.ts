/* eslint-disable */
// @ts-nocheck
/** TELA DE TESTE: banco de mentira que guarda o que a pessoa faz, em memória. Frases do curso, aluno inventado. Nunca vai pra main. */
import { USER } from './fake'
const L: Array<[string, Array<[string, string, number]>]> = [
  ['Cumprimentos e cortesia', [['We have lived in this city since my daughter was born.', 'Moramos nesta cidade desde que minha filha nasceu.', 1], ['Could you tell me where the nearest train station is, please?', 'Você poderia me dizer onde fica a estação de trem mais próxima, por favor?', 1], ["My parents watch the news every morning.", 'Meus pais assistem ao jornal toda manhã.', 1], ['Hello!', 'Olá!', 1], ['Good morning!', 'Bom dia!', 1], ['Good night!', 'Boa noite!', 1], ['Goodbye!', 'Tchau!', 1], ['Please.', 'Por favor.', 1], ['Thank you so much!', 'Muito obrigado!', 1], ['My name is Ana.', 'Meu nome é Ana.', 1], ['How are you?', 'Como vai você?', 1], ["I'm fine, thank you.", 'Estou bem, obrigado!', 1]]],
  ['Primeiro contato', [['Excuse me.', 'Com licença / Desculpe.', 1], ["I don't understand.", 'Eu não entendo.', 1], ['My name is...', 'Meu nome é...', 1], ['See you later!', 'Vejo você mais tarde!', 1], ['Can you help me?', 'Você pode me ajudar?', 1], ['Have a nice day!', 'Tenha um bom dia!', 1], ['Hello, how are you?', 'Olá, como você está?', 1], ['Nice to meet you.', 'Prazer em conhecer você.', 1], ['Where are you from?', 'De onde você é?', 1], ['How do you say this?', 'Como se diz isso?', 1]]],
  ['Como você está', [["I'm very tired today.", 'Estou muito cansado hoje.', 1], ['How are you today?', 'Como você está hoje?', 0], ["I'm fine, thanks. And you?", 'Estou bem, obrigado. E você?', 0], ["No, thank you, I'm fine.", 'Não, obrigado, estou bem.', 1], ["I'm happy today.", 'Estou feliz hoje.', 0], ["I'm hungry, I want to eat.", 'Estou com fome, quero comer.', 1], ["I'm a little sick.", 'Estou um pouco doente.', 0], ["I'm thirsty, I need some water.", 'Estou com sede, preciso de água.', 1], ["I'm not very well.", 'Não estou muito bem.', 0], ['Are you OK?', 'Você está bem?', 0]]],
  ['O verbo to be', [['Are you tired?', 'Você está cansado?', 0], ['We are ready.', 'Nós estamos prontos.', 0], ['You are right.', 'Você está certo.', 0], ['I am a student.', 'Eu sou estudante.', 0], ['I am not sure.', 'Eu não tenho certeza.', 0], ['Is she your teacher?', 'Ela é sua professora?', 0], ['She is my sister.', 'Ela é minha irmã.', 0], ['The food is good.', 'A comida está boa.', 0], ['They are my friends.', 'Eles são meus amigos.', 0], ['He is not at home.', 'Ele não está em casa.', 0]]],
  ['Países e nacionalidades', [['She is Brazilian.', 'Ela é brasileira.', 0], ['Do you speak Spanish?', 'Você fala espanhol?', 0], ['He lives in Portugal.', 'Ele mora em Portugal.', 0], ['I am from Brazil.', 'Eu sou do Brasil.', 0], ['We are learning French.', 'Nós estamos aprendendo francês.', 0], ['I speak Portuguese and English.', 'Eu falo português e inglês.', 0], ['They are from the United States.', 'Eles são dos Estados Unidos.', 0], ['Which city are you from?', 'De que cidade você é?', 0]]],
  ['Perguntas essenciais', [['What is your name?', 'Qual é o seu nome?', 0], ['How old are you?', 'Quantos anos você tem?', 0], ['What time is it?', 'Que horas são?', 1], ['Could you repeat that, please?', 'Você poderia repetir isso, por favor?', 1], ['How much does it cost?', 'Quanto custa?', 1], ['Where is the bank?', 'Onde fica o banco?', 0]]],
]
const DAY = 86400000
const day = (d: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date(Date.now() + d * DAY))
const iso = (d: number) => new Date(Date.now() + d * DAY).toISOString()
const pid = (p: number) => `10000000-0000-4000-8000-0000000000${String(p + 10)}`
const cid = (p: number, i: number) => `3${String(p).padStart(3, '0')}${String(i).padStart(4, '0')}-0000-4000-8000-000000000000`
let ids = 0, fixed = false
const uid = () => `6${String(++ids).padStart(7, '0')}-0000-4000-8000-${fixed ? '000000000000' : String(Date.now()).slice(-12).padStart(12, '0')}`

function seed(state: string) {
  const packs = [...L.map(([name], p) => ({ name, p })), ...Array.from({ length: 6 }, (_, k) => ({ name: `Lição ${k + 7}`, p: L.length + k }))].map(({ name, p }) => ({ id: pid(p), name, description: 'Frases do dia a dia.', level: 'A1', category: 'Conversação', cover_url: null, curriculum_position: p + 1, is_public: true, owner_id: null, created_at: iso(-90) }))
  const cards = packs.flatMap((pack, p) => (L[p]?.[1] ?? L[p % 6][1].map(([en, pt]) => [en.replace(/[.!?]*$/, ' now.'), pt, 0])).map(([en, pt, audio], i) => ({ id: cid(p, i), card_id: cid(p, i), pack_id: pack.id, english_phrase: en, portuguese_translation: pt, accepted_translations: null, audio_url: audio ? '/audio/kivora/002524585e83fb5125cb62e430fa05033984c24dcbbab26681018e8cf25e04de.mp3' : null, created_at: iso(-90), curriculum_position: i + 1 })))
  const row = (p: number, d: number, status: string, mode = 'multiple_choice') => ({ id: uid(), user_id: USER.id, pack_id: pid(p), assigned_date: day(d), created_at: iso(d), status, game_mode: mode, assigned_by: 'auto', reward_badge_id: null, badges: null })
  const review = (p: number, i: number, last: number, next: number, over = {}) => ({ id: uid(), user_id: USER.id, card_id: cid(p, i), pack_id: pid(p), review_date: iso(last), next_review_date: iso(next), interval_days: 3, ease_factor: 2.5, repetitions: 2, learning_step: null, lapses: 0, quality: 4, total_reviews: 3, first_reviewed_at: iso(last - 1), ...over })
  // Dia 1 na conta grátis: guia do primeiro dia terminado, uma lição feita, nove frases.
  let assignments = [row(0, 0, 'completed')], reviews = L[0][1].slice(0, 5).map((_, i) => review(0, i, 0, i < 2 ? 1 : 4, { total_reviews: 2, repetitions: 1, first_reviewed_at: iso(0), quality: i === 1 ? 1 : 4, learning_step: null }))
  if (state === 'contlicao') { assignments = [row(0, -1, 'completed'), row(1, 0, 'pending')]; reviews = reviews.map(r => ({ ...r, review_date: iso(-1), first_reviewed_at: iso(-1), next_review_date: iso(-0.1) })) }
  if (state === 'contontem') { assignments = [row(0, -1, 'completed'), row(1, -1, 'completed|extra=1', 'flashcard'), row(2, -1, 'completed|extra=1', 'flashcard'), row(3, 0, 'pending')]; reviews = [...reviews.map(r => ({ ...r, review_date: iso(-1), first_reviewed_at: iso(-1), next_review_date: iso(-0.1) })), ...L[1][1].map((_, i) => review(1, i, -1, i % 3, { total_reviews: 1, repetitions: 0, learning_step: 1, interval_days: 0, first_reviewed_at: iso(-1) }))] }
  if (state === 'contcheia') { assignments = [row(0, -3, 'completed'), row(1, -2, 'completed'), row(2, -1, 'completed'), row(3, -1, 'completed'), row(4, 0, 'completed')]; reviews = [0, 1, 2, 3, 4].flatMap(p => L[p][1].map((_, i) => review(p, i, -2, i % 2 ? -0.2 : 1, { quality: i % 5 === 1 ? 1 : 4 }))) }
  if (state === 'contprova') { assignments = packs.map((_, p) => row(p, -12 + p, 'completed')); assignments.push(row(3, 0, 'completed')); reviews = [0, 1, 2].flatMap(p => L[p][1].map((_, i) => review(p, i, -2, 2 + i))) }
  return {
    packs, cards, assignments, card_reviews: reviews, game_sessions: [], study_review_events: [], session_errors: [],
    profiles: [{ id: USER.id, username: 'bruce', role: 'member', created_at: iso(-12), weekly_report_enabled: true, avatar_url: null }],
    user_streaks: [{ user_id: USER.id, current_streak: 2, longest_streak: 4, last_activity_date: day(state === 'contontem' || state === 'contlicao' ? -1 : 0), streak_frozen_until: null }],
    user_onboarding: [{ user_id: USER.id, daily_goal_minutes: 10, interests: ['travel'], level_source: 'default', onboarding_completed_at: iso(-10), starter_pack_id: null, placement_confidence: null }],
    pro_entitlements: [], level_exam_attempts: [], blitz_runs: [], user_cefr_assessments: [],
  }
}
const store: Map<string, any> = (globalThis as any).__continuo ??= new Map()
export const reset = (key: string) => store.delete(key)
export const peek = (key: string) => store.get(key)
const like = (pattern: string) => new RegExp('^' + pattern.split('%').map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$')
const cmp = (a: any, b: any) => (typeof a === 'string' && typeof b === 'string' && /^\d{4}-\d\d-\d\dT/.test(a) && /^\d{4}-\d\d-\d\d/.test(b) ? Date.parse(a) - Date.parse(b) : a > b ? 1 : a < b ? -1 : 0)
const KEYS: Record<string, string[]> = { card_reviews: ['user_id', 'card_id'], assignments: ['user_id', 'assigned_date', 'pack_id', 'game_mode'], user_streaks: ['user_id'] }

class Live {
  tests: any[] = []; sort: any[] = []; op: any = null; one = 0; from_ = 0; to = Infinity; counted = 0
  constructor(public t: any, public name: string) {}
  test(col: string, fn: any) { this.tests.push((r: any) => { const v = col.split('.').reduce((x, k) => x?.[k], r); return fn(v ?? null) }); return this }
  select() { return this }
  insert(v: any) { this.op = { kind: 'insert', rows: [v].flat() }; return this } upsert(v: any, o: any = {}) { this.op = { kind: 'upsert', rows: [v].flat(), o }; return this }
  update(v: any) { this.op = { kind: 'update', v }; return this } delete() { this.op = { kind: 'delete' }; return this }
  eq(c: string, v: any) { return this.test(c, (x: any) => x === v) } neq(c: string, v: any) { return this.test(c, (x: any) => x !== v) } in(c: string, v: any[]) { return this.test(c, (x: any) => v.includes(x)) }
  gt(c: string, v: any) { return this.test(c, (x: any) => x !== null && cmp(x, v) > 0) } gte(c: string, v: any) { return this.test(c, (x: any) => x !== null && cmp(x, v) >= 0) }
  lt(c: string, v: any) { return this.test(c, (x: any) => x !== null && cmp(x, v) < 0) } lte(c: string, v: any) { return this.test(c, (x: any) => x !== null && cmp(x, v) <= 0) }
  is(c: string, v: any) { return this.eq(c, v) } like(c: string, v: string) { return this.test(c, (x: any) => like(v).test(String(x))) } ilike(c: string, v: string) { return this.like(c, v) }
  not(c: string, op: string, v: any) { return this.test(c, (x: any) => op === 'like' ? !like(v).test(String(x)) : op === 'is' ? x !== v : x !== v) }
  or() { return this } contains() { return this } overlaps() { return this } filter() { return this } match() { return this } abortSignal() { return this } returns() { return this } textSearch() { return this }
  order(c: string, o: any = {}) { if (!o.referencedTable) this.sort.push([c, o.ascending === false ? -1 : 1]); return this }
  limit(n: number, o: any = {}) { if (!o.referencedTable) this.to = Math.min(this.to, this.from_ + n); return this } range(a: number, b: number) { this.from_ = a; this.to = b + 1; return this }
  single() { this.one = 2; return this } maybeSingle() { this.one = 1; return this }
  join(r: any) { const o = { ...r }; if (r.pack_id) o.packs = this.t.packs.find((p: any) => p.id === r.pack_id) ?? null; if (this.name === 'card_reviews') { const c = this.t.cards.find((x: any) => x.id === r.card_id); o.cards = c ? { ...c, packs: o.packs } : null } if (this.name === 'packs') o.cards = this.t.cards.filter((c: any) => c.pack_id === r.id); if (this.name === 'game_sessions') o.assignments = this.t.assignments.find((a: any) => a.id === r.assignment_id) ?? null; return o }
  run() {
    const rows = (this.t[this.name] ??= [])
    const hit = () => rows.filter((r: any) => { const j = this.join(r); return this.tests.every(fn => fn(j)) })
    let out: any[]
    if (this.op?.kind === 'insert' || this.op?.kind === 'upsert') {
      out = []
      for (const v of this.op.rows) {
        const keys = KEYS[this.name]; const old = keys && rows.find((r: any) => keys.every(k => r[k] === v[k]))
        if (old && this.op.kind === 'insert') return { data: null, error: { code: '23505', message: 'duplicate' } }
        if (old) { if (!this.op.o.ignoreDuplicates) { Object.assign(old, v); out.push(old) } continue }
        const fresh = { id: uid(), created_at: iso(0), ...(this.name === 'card_reviews' ? { first_reviewed_at: v.total_reviews > 0 ? v.review_date : null } : {}), ...(this.name === 'game_sessions' ? { completed_at: iso(0) } : {}), ...v }
        rows.push(fresh); out.push(fresh)
      }
    } else if (this.op?.kind === 'update') { out = hit(); out.forEach((r: any) => Object.assign(r, this.op.v)) }
    else if (this.op?.kind === 'delete') { out = hit(); this.t[this.name] = rows.filter((r: any) => !out.includes(r)) }
    else out = hit()
    out = out.map((r: any) => this.join(r))
    out.sort((a: any, b: any) => { for (const [c, s] of this.sort) { const d = cmp(a[c] ?? '', b[c] ?? ''); if (d) return d * s } return 0 })
    const count = out.length
    out = out.slice(this.from_, this.to)
    return { data: this.one ? out[0] ?? null : out, count, error: this.one === 2 && !out[0] ? { message: 'no rows' } : null, status: 200 }
  }
  then(ok: any, no: any) { return Promise.resolve().then(() => this.run()).then(ok, no) }
}
export function liveClient(key: string) {
  if (!store.has(key)) { const old = ids; ids = 0; fixed = true; store.set(key, seed(key.replace(/_.*/, ''))); fixed = false; ids = old + 900 }
  const t = store.get(key)
  return {
    from: (name: string) => new Live(t, name), rpc: (name: string) => new Live({ x: name.includes('rate_limit') ? [{ allowed: true, request_count: 1, retry_after_seconds: 0 }] : [] }, 'x'),
    auth: { getUser: async () => ({ data: { user: USER }, error: null }), getSession: async () => ({ data: { session: { user: USER } }, error: null }), getClaims: async () => ({ data: { claims: { sub: USER.id } }, error: null }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
    channel: () => { const c: any = { on: () => c, subscribe: () => c, track: async () => {}, untrack: async () => {}, presenceState: () => ({}), send: async () => {}, unsubscribe: async () => {} }; return c },
    removeChannel: async () => {}, getChannels: () => [], storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }), list: async () => ({ data: [], error: null }) }) }, realtime: { setAuth() {} },
  } as any
}
