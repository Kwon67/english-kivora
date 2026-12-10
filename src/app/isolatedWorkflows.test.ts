// The test-only fluent adapter is intentionally dynamic; no untyped values enter production code.
/* eslint-disable @typescript-eslint/no-explicit-any */
import { beforeEach,describe,it,expect,vi } from 'vitest'
const state=vi.hoisted(()=>({role:'learner',client:null as unknown as (role:string)=>any}))
vi.mock('server-only',()=>({}))
vi.mock('next/cache',()=>({revalidatePath:vi.fn()}))
vi.mock('@/lib/supabase/config',()=>({supabaseUrl:'http://127.0.0.1:3212',supabaseAnonKey:'synthetic'}))
vi.mock('@/lib/supabase/server',()=>({createClient:async()=>state.client(state.role),createAdminClient:()=>state.client('service')}))
vi.mock('@/lib/tts',()=>({parseTtsVoice:(voice:string)=>voice,TTS_DEFAULT_VOICE:'synthetic',synthesizeSpeechToBuffer:async()=>{throw Error('No external audio in test')}}))
vi.mock('@/features/security/lib/security',()=>({getAdminSecret:()=> 'synthetic',getStandardAuthError:vi.fn(),getClientIp:vi.fn(),hashSecurityValue:vi.fn(),isRateLimited:vi.fn(),getSecurityBlock:vi.fn(),peekRateLimit:vi.fn(),recordSecurityEvent:vi.fn()}))
import { createManualUserPackAction,appendCardsToUserPackAction,setUserPacksFolderAction,deleteUserPackAction } from './profile-pack-actions'
import { updateWeeklyReportPreferenceAction } from './actions'
import { GET as evaluateMedals } from './api/cron/evaluate-medals/route'
const owner='11111111-1111-4111-8111-111111111111',other='22222222-2222-4222-8222-222222222222'
const owned='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',privatePack='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',publicPack='cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const reset=async(config={})=>fetch('http://127.0.0.1:3212/reset',{method:'POST',body:JSON.stringify(config)})
const rpc=async(role:string,name:string,args:object,actor?:string)=>(await fetch('http://127.0.0.1:3212/rpc',{method:'POST',body:JSON.stringify({role,name,args,actor})})).json()

describe.skipIf(process.env.KIVORA_ISOLATED_WORKFLOWS!=='1')('real server actions against isolated PostgreSQL',()=>{
 beforeEach(async()=>{const path=new URL('../../scripts/lib/isolated-learning-client.mjs',import.meta.url).href;state.client=(await import(/* @vite-ignore */ path)).createIsolatedClient;state.role='learner';await reset()})
 it('creates, reads, appends, moves and removes an owned collection, with database cascade',async()=>{
  const created=await createManualUserPackAction({name:'Synthetic collection',cards:[{en:'A new beginning.',pt:'Um novo começo.'}]})
  expect(created.success).toBe(true);if(!created.success)throw Error(created.error)
  expect((await state.client('learner').from('cards').select('*').eq('pack_id',created.packId)).data).toHaveLength(1)
  expect((await appendCardsToUserPackAction({packId:created.packId,cards:[{en:'A new beginning.',pt:'Um novo começo.'},{en:'A shared plan.',pt:'Um plano compartilhado.'}]})).success).toBe(true)
  expect((await state.client('learner').from('cards').select('*').eq('pack_id',created.packId)).data).toHaveLength(2)
  expect((await setUserPacksFolderAction([created.packId],'Viagens')).success).toBe(true)
  expect((await state.client('learner').from('packs').select('*').eq('id',created.packId).single()).data.category).toBe('Viagens')
  expect((await deleteUserPackAction(created.packId)).success).toBe(true)
  expect((await state.client('service').from('cards').select('*').eq('pack_id',created.packId)).data).toHaveLength(0)
 })
 it('blocks foreign collection mutations and hides private packs/cards under the existing RLS',async()=>{
  expect((await appendCardsToUserPackAction({packId:privatePack,cards:[{en:'Wrong owner.',pt:'Dono incorreto.'}]})).success).toBe(false)
  expect((await deleteUserPackAction(privatePack)).success).toBe(false)
  expect((await setUserPacksFolderAction([owned,privatePack],'No')).success).toBe(false)
  expect((await state.client('learner').from('packs').select('*').eq('id',privatePack)).data).toHaveLength(0)
  expect((await state.client('learner').from('cards').select('*').eq('pack_id',privatePack)).data).toHaveLength(0)
  expect((await state.client('admin').from('packs').select('*').eq('id',privatePack)).data).toHaveLength(1)
  expect((await state.client('learner').from('cards').insert({pack_id:privatePack,english_phrase:'forged'})).error).toBeTruthy()
 })
 it('searches both languages and pages without repeats while excluding another owner',async()=>{
  const db=state.client('learner'),base=()=>db.from('cards').select('*',{count:'exact'}).eq('packs.owner_id',owner).order('created_at',{ascending:false}).order('id')
  const a=await base().range(0,49),b=await base().range(50,99)
  expect(a.count).toBe(55);expect(a.data).toHaveLength(50);expect(b.data).toHaveLength(5);expect(new Set([...a.data,...b.data].map((r:any)=>r.id)).size).toBe(55)
  expect((await base().or('english_phrase.ilike.%word 03%,portuguese_translation.ilike.%Palavra 3%')).data.length).toBeGreaterThan(0)
 })
 it('does not import duplicates when the existing-card lookup fails',async()=>{
  await reset({fault:{table:'cards'}})
  const result=await appendCardsToUserPackAction({packId:owned,cards:[{en:'Local word 01',pt:'Palavra 1'}]})
  expect(result.success).toBe(false);expect((await state.client('service').from('cards').select('*').eq('pack_id',owned)).data).toHaveLength(55)
 })
 it('persists only the authenticated user preference and reports database failure',async()=>{
  expect((await updateWeeklyReportPreferenceAction(false)).success).toBe(true)
  expect((await state.client('service').from('profiles').select('*').eq('id',owner).single()).data.weekly_report_enabled).toBe(false)
  expect((await state.client('service').from('profiles').select('*').eq('id',other).single()).data.weekly_report_enabled).toBe(true)
  await reset({fault:{table:'profiles',mutationOnly:true}});expect((await updateWeeklyReportPreferenceAction(false)).success).toBe(false)
  state.role='anon';expect((await updateWeeklyReportPreferenceAction(false)).success).toBe(false)
 })
 async function seedCompetition(){
  const db=state.client('service'),badge=(await db.from('badges').insert({name:'Local medal',description:'Synthetic',icon_name:'Star',condition_type:'competition',target_value:1}).select('*').single()).data
  const rows=(await db.from('assignments').insert([{user_id:owner,pack_id:publicPack,assigned_date:'2026-11-15',game_mode:'typing',status:'completed|tl=15',reward_badge_id:badge.id},{user_id:other,pack_id:publicPack,assigned_date:'2026-11-15',game_mode:'typing',status:'completed'}]).select('*')).data
  await db.from('game_sessions').insert(rows.map((a:any)=>({user_id:a.user_id,assignment_id:a.id,correct_answers:a.user_id===owner?8:10,wrong_answers:a.user_id===owner?2:0,max_streak:8})))
  return {db,badge}
 }
 it('runs the actual medal cron locally: auth, reward scope, metadata status and repeat safety',async()=>{
  vi.stubEnv('CRON_SECRET','local-only');vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-16T15:00:00Z'))
  const {db,badge}=await seedCompetition()
  expect((await evaluateMedals(new Request('http://localhost/cron'))).status).toBe(401)
  const request=()=>new Request('http://localhost/cron',{headers:{authorization:'Bearer local-only'}})
  const response=await evaluateMedals(request());expect(response.status).toBe(200);expect((await response.json()).details[0].winner_id).toBe(owner)
  expect((await db.from('user_badges').select('*')).data).toMatchObject([{user_id:owner,badge_id:badge.id}])
  await evaluateMedals(request());expect((await db.from('user_badges').select('*')).data).toHaveLength(1)
 })
 it('keeps a competition pending when badge persistence fails and succeeds on retry',async()=>{
  vi.stubEnv('CRON_SECRET','local-only');vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-16T15:00:00Z'))
  const {db,badge}=await seedCompetition()
  await fetch('http://127.0.0.1:3212/fault',{method:'POST',body:JSON.stringify({table:'user_badges',mutationOnly:true})})
  const request=()=>new Request('http://localhost/cron',{headers:{'x-cron-secret':'local-only'}})
  expect((await evaluateMedals(request())).status).toBe(500);expect((await db.from('assignments').select('*').eq('reward_badge_id',badge.id).single()).data.reward_evaluated).toBe(false)
  await evaluateMedals(request());expect((await db.from('user_badges').select('*')).data).toHaveLength(1)
 })

 it('does not close a medal competition before the local date has ended',async()=>{
  vi.stubEnv('CRON_SECRET','local-only');vi.useFakeTimers({toFake:['Date']});vi.setSystemTime(new Date('2026-11-16T01:00:00Z'))
  const {db}=await seedCompetition()
  const response=await evaluateMedals(new Request('http://localhost/cron',{headers:{authorization:'Bearer local-only'}}))
  expect(response.status).toBe(200);expect((await db.from('user_badges').select('*')).data).toHaveLength(0)
  expect((await db.from('assignments').select('*')).data.every((a:any)=>a.reward_evaluated===false)).toBe(true)
 })

 async function verifiedEvent(userId=owner,wrong=0){
  const db=state.client('service')
  const assignment=(await db.from('assignments').insert({user_id:userId,pack_id:publicPack,game_mode:'typing',assigned_date:'2026-11-16',status:'completed'}).select('*').single()).data
  const session=(await db.from('game_sessions').insert({user_id:userId,assignment_id:assignment.id,correct_answers:999,wrong_answers:0,max_streak:999}).select('*').single()).data
  // Deliberately disagree with untrusted legacy scores; only verifier evidence is consumed.
  const result=await (await fetch('http://127.0.0.1:3212/attest',{method:'POST',body:JSON.stringify({sessionId:session.id,userId,correct:1,wrong})})).json()
  return {event:result.data,session,assignment}
 }
 it('rejects event/user forgery, missing session identity and direct client attestation',async()=>{
  const {event,session}=await verifiedEvent()
  const duplicate=await (await fetch('http://127.0.0.1:3212/attest',{method:'POST',body:JSON.stringify({sessionId:session.id,userId:owner})})).json();expect(duplicate.error?.code).toBe('23505')
  for(const role of ['anon','learner','admin']){
   expect((await rpc(role,'consume_verified_game_event',{p_event_id:event.id})).error?.code).toBe('42501')
   expect((await state.client(role).from('verified_game_events').insert({session_id:session.id,user_id:owner,verified_mode:'typing',verification_method:'server_answer_check_v1',correct_answers:1,wrong_answers:0})).error?.code).toBe('42501')
  }
  expect((await rpc('service','consume_verified_game_event',{p_event_id:event.id})).error?.code).toBe('42501')
  expect((await rpc('service','consume_verified_game_event',{p_event_id:event.id},'other')).error?.code).toBe('42501')
  expect((await rpc('service','consume_verified_game_event',{p_event_id:session.id},'learner')).error?.code).toBe('42501')
  expect((await state.client('service').from('processed_events').select('*')).data).toHaveLength(0)
 })
 it('rejects a certified event whose persisted source belongs to another user',async()=>{
  const {session}=await verifiedEvent(other)
  // A malicious legacy insert is possible under existing session INSERT RLS.
  const forged=(await state.client('learner').from('game_sessions').insert({user_id:owner,assignment_id:session.assignment_id,correct_answers:100,wrong_answers:0}).select('*').single()).data
  const attested=await (await fetch('http://127.0.0.1:3212/attest',{method:'POST',body:JSON.stringify({sessionId:forged.id,userId:owner})})).json()
  expect((await rpc('service','consume_verified_game_event',{p_event_id:attested.data.id},'learner')).error?.code).toBe('42501')
 })
 it('keeps both SQL functions invoker-only and the proposal inaccessible to public clients',async()=>{
  const audit=await (await fetch('http://127.0.0.1:3212/audit-integrity')).json()
  expect(audit).toEqual({invoker_only:true,client_private_schema:false,anon_group_rpc:false,client_mission_rpc:false,worker_edits_attestation:false,worker_deletes_receipts:false})
 })

})
