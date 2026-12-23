/* eslint-disable */
// @ts-nocheck
/** TELA DE TESTE: dados inventados, nenhum acesso ao banco. Esta branch nunca vai pra main. */
import { liveClient } from './live'
const DAY = 86400000
const now = Date.now()
const iso = (d: number, h = 0) => new Date(now + d * DAY + h * 3600000).toISOString()
const day = (d: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Maceio' }).format(new Date(now + d * DAY))
export const USER = { id: '00000000-0000-4000-8000-000000000001', email: 'teste@exemplo.com', created_at: iso(-60), app_metadata: {}, user_metadata: { kivora_profile: { name: 'Bruce', character: 'onca' } }, identities: [], factors: [] }
const P: Array<[string, string, string, string]> = [
  ['A1', 'Primeiras frases', 'Cumprimentar, se apresentar e pedir o básico.', 'Conversação'], ['A1', 'Minha rotina', 'Horários, hábitos e o que você faz todo dia.', 'Rotina'],
  ['A1', 'No restaurante', 'Cardápio, pedido e conta.', 'Comida'], ['A1', 'Família e amigos', 'Falar de quem está perto de você.', 'Pessoas'],
  ['A1', 'Pela cidade', 'Pedir direção e chegar onde você quer.', 'Viagem'], ['A1', 'Compras do dia', 'Preços, tamanhos e formas de pagar.', 'Compras'],
  ['A1', 'O tempo lá fora', 'Clima, estações e planos.', 'Cotidiano'], ['A1', 'Em casa', 'Cômodos, objetos e tarefas.', 'Casa'],
  ['A2', 'No aeroporto', 'Do check-in ao portão de embarque.', 'Viagem'], ['A2', 'No hotel', 'Reservas, pedidos e problemas no quarto.', 'Viagem'], ['A2', 'Saúde', 'Explicar o que você sente.', 'Saúde'], ['A2', 'Histórias do passado', 'Contar o que aconteceu.', 'Gramática'],
  ['B1', 'Reuniões', 'Participar, concordar e propor.', 'Trabalho'], ['B1', 'Entrevista', 'Falar da sua experiência.', 'Trabalho'], ['B2', 'Negociação', 'Defender um ponto com calma.', 'Trabalho'], ['B2', 'Notícias', 'Entender e comentar o que saiu hoje.', 'Mundo'],
  ['C1', 'Ironia e humor', 'Entender o que não foi dito.', 'Cultura'], ['C2', 'Precisão', 'Escolher a palavra exata.', 'Estilo'],
]
const PH: Array<[string, string]> = [
  ['Could you say that again, please?', 'Você pode repetir, por favor?'], ['I usually wake up at seven.', 'Eu costumo acordar às sete.'], ['Can I have the bill, please?', 'Pode me trazer a conta, por favor?'], ['Where is the nearest bus stop?', 'Onde fica o ponto de ônibus mais próximo?'],
  ['I am looking for a small jacket.', 'Estou procurando uma jaqueta pequena.'], ['She is my older sister.', 'Ela é minha irmã mais velha.'], ['It looks like it is going to rain.', 'Parece que vai chover.'], ['The keys are on the kitchen table.', 'As chaves estão na mesa da cozinha.'],
  ['What do you do for a living?', 'Você trabalha com o quê?'], ['I would like a window seat.', 'Eu gostaria de um assento na janela.'], ['How long does it take to get there?', 'Quanto tempo leva pra chegar lá?'], ['I have been here before.', 'Eu já estive aqui antes.'],
]
const packs = P.map(([level, name, description, category], i) => ({ id: `10000000-0000-4000-8000-0000000000${String(i + 10)}`, name, description, level, category, cover_url: null, curriculum_position: i + 1, is_public: true, owner_id: null, created_at: iso(-90 + i), stage: null, cards: [{ count: 10 }], assignments: [] as any[] }))
const mine = [['Séries que eu vejo', 14], ['Trabalho no hotel', 9], ['Letras de música', 6]].map(([name, count], i) => ({ id: `20000000-0000-4000-8000-0000000000${i + 10}`, name, description: null, level: null, category: 'Pessoal', cover_url: null, curriculum_position: null, is_public: false, owner_id: USER.id, created_at: iso(-20 + i), cards: [{ count }], assignments: i === 0 ? [{ id: 'a-mine', status: 'pending', game_mode: 'flashcard' }] : [] }))
const allPacks = [...packs, ...mine]
const cards = allPacks.flatMap((pack, p) => PH.slice(0, 10).map((_, i) => { const [en, pt] = PH[(i + p * 3) % PH.length]; const id = `3${String(p).padStart(3, '0')}${String(i).padStart(4, '0')}-0000-4000-8000-000000000000`; return { id, card_id: id, pack_id: pack.id, english_phrase: en, portuguese_translation: pt, en, pt, audio_url: null, created_at: iso(-80 + i), curriculum_position: i, packs: pack } }))
const reviews = cards.slice(0, 46).map((card, i) => ({ id: `r${i}`, user_id: USER.id, card_id: card.id, pack_id: card.pack_id, review_date: iso(-3), next_review_date: i < 14 ? day(0) + 'T05:00:00Z' : iso(1 + (i % 9)), interval_days: i < 14 ? 1 + i % 4 : [2, 6, 14, 30, 45][i % 5], ease_factor: 2.5, repetitions: i % 6, learning_step: null, lapses: i % 11 === 0 ? 9 : i % 3, quality: i % 11 === 0 ? 1 : 4, total_reviews: 3 + i % 5, first_reviewed_at: iso(-20), cards: card, packs: card.packs }))
const assignments = [0, 1, 2, 3, 4, 5, 6].map((p, i) => ({ id: `4000000${i}-0000-4000-8000-000000000000`, user_id: USER.id, pack_id: packs[p].id, assigned_date: i < 4 ? day(-9 + i) : day(0), created_at: iso(-9 + i), status: i < 4 ? 'completed' : i === 5 ? 'incomplete' : 'pending', game_mode: ['flashcard', 'multiple_choice', 'typing', 'matching', 'multiple_choice', 'listening', 'speaking'][i], assigned_by: null, reward_badge_id: null, packs: packs[p], badges: null }))
const modes = ['flashcard', 'multiple_choice', 'typing', 'listening', 'speaking', 'matching']
const sessions = Array.from({ length: 44 }, (_, i) => { const correct = 6 + (i * 7) % 5, wrong = (i * 3) % 4; const pack = packs[i % 7]; return { id: `5${i}`, user_id: USER.id, completed_at: iso(-(i * 1.4) - 0.05), correct_answers: correct, wrong_answers: wrong, max_streak: 3 + i % 8, assignments: { status: 'completed', game_mode: modes[i % 6], packs: pack, badges: null }, session_errors: Array.from({ length: wrong }, (_, e) => { const card = cards[(i % 5) * 4 + e]; return { id: `e${i}-${e}`, created_at: iso(-(i * 1.4) - 0.05), card_id: card.id, cards: card } }) } })
const events = Array.from({ length: 420 }, (_, i) => ({ id: `v${i}`, user_id: USER.id, reviewed_at: iso(-((i * 0.17) % 70) - ((i % 7 === 3) ? 2 : 0)), mode: i % 2 ? 'multiple_choice' : null, outcome: i % 2 ? (i % 6 ? 'correct' : 'wrong') : null, quality: i % 5 ? 4 : 1 }))
const base: Record<string, any[]> = {
  packs: allPacks, cards, card_reviews: reviews, assignments, game_sessions: sessions, study_review_events: events,
  profiles: [{ id: USER.id, username: 'bruce', role: 'member', created_at: iso(-60), weekly_report_enabled: true, avatar_url: null }],
  user_streaks: [{ user_id: USER.id, current_streak: 6, longest_streak: 11, last_activity_date: day(0), streak_frozen_until: null }],
  user_onboarding: [{ user_id: USER.id, daily_goal_minutes: 10, interests: ['travel', 'work'], level_source: 'placement', onboarding_completed_at: iso(-50), starter_pack_id: packs[0].id, placement_confidence: 80 }],
  blitz_runs: Array.from({ length: 6 }, (_, i) => ({ id: `b${i}`, user_id: USER.id, score: 90 + i * 34, max_combo: 4 + i, created_at: iso(-i) })),
  level_exam_attempts: [], pro_entitlements: [], billing_provider_links: [], billing_checkout_sessions: [], context_practice_attempts: [], push_subscriptions: [], user_cefr_assessments: [], security_blocks: [],
}
const NOVO = [['Good morning!', 'Bom dia!'], ['How are you?', 'Como você está?'], ['Excuse me.', 'Com licença.'], ['I am a student.', 'Eu sou estudante.'], ['She is my sister.', 'Ela é minha irmã.'], ['Are you tired?', 'Você está cansado?'], ['You are right.', 'Você tem razão.'], ['The food is hot.', 'A comida está quente.'], ["I'm ready to go.", 'Estou pronto pra ir.'], ["It's very late.", 'Está muito tarde.']]
function novo(state: string) {
  const step = state === 'novo2' ? 2 : state === 'novo3' ? 3 : 1
  const pack = { ...packs[0], name: 'Cumprimentos e cortesia' }
  const its = NOVO.map(([en, pt], i) => { const id = `39990${String(i).padStart(3, '0')}-0000-4000-8000-000000000000`; return { id, card_id: id, pack_id: pack.id, english_phrase: en, portuguese_translation: pt, audio_url: null, created_at: iso(-80 + i), curriculum_position: i, packs: pack } })
  const rv = step === 1 ? [] : its.slice(0, 5).map((card, i) => ({ id: `n${i}`, user_id: USER.id, card_id: card.id, pack_id: pack.id, review_date: new Date().toISOString(), next_review_date: new Date(Date.now() + 5 * 60000).toISOString(), interval_days: 0, ease_factor: 2.5, repetitions: 0, learning_step: 1, lapses: 0, quality: 4, total_reviews: 1, first_reviewed_at: new Date().toISOString(), cards: card, packs: pack }))
  const lesson = { ...assignments[0], id: '49990000-0000-4000-8000-000000000000', pack_id: pack.id, packs: pack, assigned_date: day(0), created_at: iso(0), status: step === 3 ? 'completed' : 'pending', game_mode: 'flashcard' }
  return { ...base, packs: [pack, ...packs.slice(1)], cards: [...its, ...cards.filter(c => c.pack_id !== pack.id)], card_reviews: rv, assignments: [lesson], game_sessions: [], study_review_events: [], blitz_runs: [], user_streaks: [], profiles: [{ ...base.profiles[0], created_at: iso(0) }] }
}
const NAMES = ['marina_alves', 'theo.lima', 'lia_souza', 'caio_melo', 'nina_prado', 'davi_ramos', 'joana_castelo_branco', 'pedro_h', 'bia_nunes', 'rafa_dias', 'otavio', 'clara_v', 'igor_teles']
const FOLDERS = ['Primeiros passos', 'Primeiros passos', 'Primeiros passos', 'Viagem', 'Viagem', 'Dia a dia', 'Dia a dia', 'Dia a dia', 'Viagem', 'Viagem', 'Saúde e bem-estar', 'Gramática', 'Trabalho e entrevistas', 'Trabalho e entrevistas', 'Trabalho e entrevistas', 'Notícias e cultura', 'Notícias e cultura', null]
function admin(state: string) {
  const vazio = state === 'adminvazio'
  const me = { ...base.profiles[0], role: 'admin', email: 'bruce@exemplo.com', last_seen_at: iso(0, -0.1) }
  const people = vazio ? [] : NAMES.map((username, i) => ({ id: `00000000-0000-4000-8000-0000000001${String(i + 10)}`, username, email: `${username}@exemplo.com`, role: 'member', created_at: iso(-70 + i * 5), last_seen_at: i === 11 ? null : iso(-(i * i * 0.31) - 0.02), weekly_report_enabled: true, avatar_url: null }))
  const profiles = [me, ...people]
  const pk = packs.map((pack, p) => { const n = p === 3 ? 46 : 8 + (p * 5) % 13; const full = Array.from({ length: n }, (_, i) => { const [en, pt] = PH[(i + p * 3) % PH.length]; const id = `7${String(p).padStart(3, '0')}${String(i).padStart(4, '0')}-0000-4000-8000-000000000000`; return { id, card_id: id, pack_id: pack.id, english_phrase: i < 12 ? en : `${en.replace(/[.?!]$/, '')} (${i + 1}).`, portuguese_translation: pt, en, pt, accepted_translations: i % 4 === 0 ? ['Outra forma de dizer'] : null, audio_url: (i + p) % 4 ? '/x.mp3' : null, order_index: i, created_at: iso(-80 + i) } }); return { ...pack, category: FOLDERS[p], cards: full } })
  const sess = vazio ? [] : people.slice(0, 10).flatMap((u, i) => Array.from({ length: 26 - i * 2 }, (_, k) => { const wrong = (k * 3 + i) % 5, correct = 6 + (i + k * 7) % 8; const pack = pk[(k + i) % 9]; return { id: `s${i}-${k}`, user_id: u.id, completed_at: iso(-(k * 1.1) - (i > 5 ? 1 : 0) - 0.03 * i), correct_answers: correct, wrong_answers: wrong, max_streak: 3 + (i + k) % 9, profiles: { username: u.username }, assignments: { status: 'completed', game_mode: modes[(k + i) % 6], packs: pack, badges: null }, session_errors: Array.from({ length: wrong }, (_, e) => { const card = pack.cards[(e + k % 3) % pack.cards.length]; return { id: `se${i}-${k}-${e}`, created_at: iso(-(k * 1.1), e * 0.02), card_id: card.id, cards: card } }) } }))
  const asg = vazio ? [] : people.slice(0, 10).flatMap((u, i) => Array.from({ length: 6 }, (_, k) => { const done = (k * 3 + i) % 4 !== 0 || i === 1; return { id: `g${i}-${k}`, user_id: u.id, pack_id: pk[(i + k) % 9].id, assigned_date: k < 2 ? day(0) : day(-k), created_at: iso(-k), status: done ? 'completed' : 'pending', game_mode: modes[(i + k) % 6], assigned_by: 'auto', packs: pk[(i + k) % 9], profiles: { id: u.id, username: u.username }, game_sessions: done ? [sess.find(s => s.user_id === u.id)] : [] } }))
  const rev = vazio ? [] : people.slice(0, 11).flatMap((u, i) => Array.from({ length: 34 - i * 3 }, (_, k) => ({ id: `rv${i}-${k}`, user_id: u.id, card_id: pk[k % 9].cards[k % 8].id, review_date: iso(-(k * 0.8) - (i % 2 ? 0.02 : 0.01)), next_review_date: iso(2), quality: (k + i) % 6, repetitions: (k + i) % 7, interval_days: 4, ease_factor: 2.5, total_reviews: 3 })))
  const ev = vazio ? [] : Array.from({ length: 46 }, (_, i) => ({ user_id: people[i % 9].id, resource_id: `res${i % 6}`, resource_title: ['Podcast: pedindo um café', 'Vídeo: check-in no hotel', 'Leitura: um dia na cidade', 'Exercício de escuta: números', 'Conversa guiada: apresentação', 'Revisão: verbo to be'][i % 6], stage: ['Descoberta', 'Prática', 'Revisão', 'Produção'][i % 4], level: ['A1', 'A2', 'B1'][i % 3], resource_kind: ['podcast', 'vídeo', 'leitura'][i % 3], created_at: iso(-(i * 0.6)) }))
  const plans = vazio ? [] : Array.from({ length: 30 }, (_, i) => ({ user_id: people[i % 9].id, plan_date: day(-i), stage: ['Base', 'Consolidação', 'Expansão'][i % 3], level: ['A1', 'A2'][i % 2], outcome_status: ['improved', 'engaged', 'pending', 'improved', 'stalled'][i % 5], resource_ids: [] }))
  const evid = vazio ? [] : Array.from({ length: 260 }, (_, i) => ({ id: `ev${i}`, user_id: people[i % 3].id, reviewed_at: iso(-((i * 0.17) % 40)), mode: ['multiple_choice', 'typing', 'listening', 'speaking'][i % 4], outcome: i % 5 ? 'correct' : 'wrong', quality: 4 }))
  return { ...base, profiles, packs: vazio ? [] : pk, cards: vazio ? [] : pk.flatMap(p => p.cards), game_sessions: sess, assignments: asg, card_reviews: rev, learning_resource_events: ev, learning_plan_history: plans, study_review_events: evid,
    user_streaks: people.map((u, i) => ({ user_id: u.id, current_streak: [12, 6, 0, 3, 1, 8, 0, 2, 0, 5, 0, 0, 1][i], longest_streak: [31, 14, 6, 9, 4, 8, 0, 7, 3, 5, 2, 0, 1][i] })),
    personal_learning_jobs: people.slice(0, 5).map(u => ({ user_id: u.id, plan_date: day(0), status: 'ready', plan: { reasons: ['Escuta abaixo de 80% nas últimas duas semanas.', 'Vocabulário de viagem ainda pouco praticado.'], assignmentModes: ['listening', 'typing', 'flashcard'] } })) }
}
function tables(state: string) {
  if (state.startsWith('admin')) return admin(state)
  if (state.startsWith('novo')) return novo(state)
  if (state === 'longo') {
    const extra = Array.from({ length: 40 }, (_, i) => ({ ...packs[i % 8], id: `10000000-0000-4000-8000-0000000009${i + 10}`, name: `${packs[i % 8].name} ${Math.floor(i / 8) + 2}`, curriculum_position: 100 + i }))
    const a1 = [...packs.filter(q => q.level === 'A1'), ...extra]; const rest = packs.filter(q => q.level !== 'A1').map(q => ({ ...q, curriculum_position: q.curriculum_position + 500 }))
    const done = a1.slice(0, 14).map((pack, i) => ({ ...assignments[0], id: `41000000-0000-4000-8000-0000000000${i + 10}`, pack_id: pack.id, packs: pack, assigned_date: day(-20 + i), created_at: iso(-20 + i), status: 'completed' }))
    return { ...base, packs: [...a1, ...rest, ...mine], cards: [...cards, ...extra.map((pack, i) => ({ ...cards[i], id: `39100000-0000-4000-8000-0000000000${i + 10}`, card_id: `39100000-0000-4000-8000-0000000000${i + 10}`, pack_id: pack.id, packs: pack }))], assignments: done }
  }
  if (state === 'intro') return { ...base, user_onboarding: [{ user_id: USER.id, daily_goal_minutes: null, interests: [], level_source: null, onboarding_completed_at: null, starter_pack_id: null, placement_confidence: null }], assignments: [], card_reviews: [], game_sessions: [] }
  if (state === 'vazio') return { ...base, card_reviews: [], game_sessions: [], study_review_events: [], blitz_runs: [], packs, cards: cards.filter(c => c.packs.is_public), assignments: assignments.map(a => ({ ...a, status: 'completed', assigned_date: day(-3) })) }
  if (state === 'pro') return { ...base, pro_entitlements: [{ user_id: USER.id, status: 'active', current_period_end: iso(20), grace_period_ends_at: null, revoked_at: null, metadata: {} }], billing_provider_links: [{ user_id: USER.id, provider: 'abacatepay', provider_subscription_id: 'x' }] }
  if (state === 'admin') return { ...base, profiles: [{ ...base.profiles[0], role: 'admin' }] }
  return base
}
class Q {
  rows: any[]; one = false; write = false; n = 0
  constructor(rows: any[]) { this.rows = [...rows] }
  k(col: string, test: (v: any) => boolean) { if (!col.includes('.')) this.rows = this.rows.filter(r => !(col in r) || test(r[col])); return this }
  select() { return this } insert() { this.write = true; return this } upsert() { return this.insert() } update() { return this.insert() } delete() { return this.insert() }
  eq(c, v) { return this.k(c, x => x === v) } neq(c, v) { return this.k(c, x => x !== v) } in(c, v) { return this.k(c, x => v.includes(x)) }
  gte(c, v) { return this.k(c, x => x >= v) } gt(c, v) { return this.k(c, x => x > v) } lte(c, v) { return this.k(c, x => x <= v) } lt(c, v) { return this.k(c, x => x < v) }
  is(c, v) { return this.k(c, x => (x ?? null) === v) } not() { return this } or() { return this } ilike() { return this } like(c, v) { return v.endsWith('%') ? this.k(c, x => String(x).startsWith(v.slice(0, -1))) : this } contains() { return this } filter() { return this } match() { return this } overlaps() { return this } textSearch() { return this } returns() { return this } abortSignal() { return this }
  order(c, o: any = {}) { const s = o.ascending === false ? -1 : 1; this.rows.sort((a, b) => (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * s); return this }
  limit(n) { this.n = this.n || this.rows.length; this.rows = this.rows.slice(0, n); return this }
  range(a, b) { this.n = this.rows.length; this.rows = this.rows.slice(a, b + 1); return this }
  single() { this.one = true; return this } maybeSingle() { return this.single() }
  slow = false; bad = false
  then(ok, no) { if (this.bad) return Promise.resolve({ data: null, count: 0, error: { message: 'erro de teste' }, status: 500 }).then(ok, no); if (this.slow) return new Promise(r => setTimeout(r, 25000)).then(() => { this.slow = false; return this.then(ok, no) }); return Promise.resolve({ data: this.write ? (this.one ? null : []) : this.one ? this.rows[0] ?? null : this.rows, count: this.n || this.rows.length, error: null, status: 200 }).then(ok, no) }
}
const board = ['Marina', 'Theo', 'bruce', 'Lia', 'Caio', 'Nina', 'Davi'].map((username, i) => ({ rank: i + 1, user_id: i === 2 ? USER.id : `x${i}`, username, score: 412 - i * 53, max_combo: 14 - i }))
export function fakeClient(state = '') {
  if (state.startsWith('cont')) return liveClient(state)
  const t = tables(state)
  return {
    from: (name: string) => { const q = new Q(t[name] ?? []); if (state === 'adminlento') q.slow = true; if (state === 'adminerro' && name !== 'profiles') q.bad = true; return q },
    rpc: (name: string, args: any = {}) => new Q(name.includes('blitz_leaderboard') ? (state === 'vazio' ? [] : board.slice(0, args.p_limit ?? 9)) : name.includes('rate_limit') ? [{ allowed: true, request_count: 1, retry_after_seconds: 0 }] : []),
    auth: { getUser: async () => ({ data: { user: USER }, error: null }), getSession: async () => ({ data: { session: { user: USER } }, error: null }), getClaims: async () => ({ data: { claims: { sub: USER.id } }, error: null }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }), signOut: async () => ({ error: null }), mfa: { listFactors: async () => ({ data: { all: [], totp: [] }, error: null }), getAuthenticatorAssuranceLevel: async () => ({ data: { currentLevel: 'aal1', nextLevel: 'aal1' }, error: null }) }, admin: { createUser: async () => { await new Promise(r => setTimeout(r, 900)); return { data: { user: { id: '00000000-0000-4000-8000-000000000199' } }, error: null } }, deleteUser: async () => ({ error: null }), updateUserById: async () => { await new Promise(r => setTimeout(r, 900)); return { data: {}, error: null } }, listUsers: async () => ({ data: { users: [USER] }, error: null }), getUserById: async () => ({ data: { user: USER }, error: null }) } },
    channel: () => { const c: any = { on: () => c, subscribe: () => c, track: async () => {}, untrack: async () => {}, presenceState: () => ({}), send: async () => {}, unsubscribe: async () => {} }; return c },
    removeChannel: async () => {}, getChannels: () => [], storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: '' } }), list: async () => ({ data: [], error: null }) }) }, realtime: { setAuth() {} },
  } as any
}
