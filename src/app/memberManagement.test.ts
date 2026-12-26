import {beforeEach,describe,expect,it,vi} from 'vitest'
const mocks=vi.hoisted(()=>({
  role:'admin',
  targetRole:'member' as string|null,
  existingUsername:null as {id:string}|null,
  userId:'11111111-1111-4111-8111-111111111111',
  revalidate:vi.fn(),
  fetch:vi.fn(),
  createUser:vi.fn(),
  deleteUser:vi.fn(),
  upsert:vi.fn(),
}))
vi.mock('@/features/billing/providers/stripe',()=>({billingAllowsDeletion:async()=>true}))
vi.mock('server-only',()=>({}))
vi.mock('@/lib/supabase/config',()=>({supabaseUrl:'https://example.test',supabaseAnonKey:'test'}))
vi.mock('@/features/security/lib/security',()=>({getStandardAuthError:vi.fn(),getClientIp:vi.fn(),hashSecurityValue:vi.fn(),isRateLimited:vi.fn(),getSecurityBlock:vi.fn(),peekRateLimit:vi.fn(),recordSecurityEvent:vi.fn()}))
vi.mock('@/features/auth/lib/pwnedPassword',()=>({isPasswordPwned:async()=>false,PWNED_PASSWORD_MESSAGE:'pwned'}))
vi.mock('next/cache',()=>({revalidatePath:mocks.revalidate}))
vi.mock('@/lib/supabase/server',()=>({
  createAdminClient:()=>({
    auth:{admin:{createUser:mocks.createUser,deleteUser:mocks.deleteUser}},
    from:()=>({
      select:(columns:string)=>({eq:()=>({maybeSingle:async()=>columns==='id'
        ?{data:mocks.existingUsername,error:null}
        :{data:mocks.targetRole?{role:mocks.targetRole}:null,error:null}})}),
      upsert:mocks.upsert,
    }),
  }),
  createClient:async()=>({auth:{getUser:async()=>({data:{user:{id:mocks.userId}}})},from:()=>({select:()=>({eq:()=>({single:async()=>({data:{role:mocks.role}}),maybeSingle:async()=>({data:{role:mocks.targetRole},error:null})})})})}),
}))
import {createMember,deleteMember} from './actions'
const target='22222222-2222-4222-8222-222222222222'
const form=(username:string,password:string)=>{const f=new FormData();f.set('username',username);f.set('password',password);return f}
describe('member management authorization',()=>{
 beforeEach(()=>{
  mocks.role='admin';mocks.targetRole='member';mocks.existingUsername=null;vi.clearAllMocks();vi.stubGlobal('fetch',mocks.fetch)
  mocks.deleteUser.mockResolvedValue({error:null})
  mocks.createUser.mockResolvedValue({data:{user:{id:target}},error:null})
  mocks.upsert.mockResolvedValue({error:null})
 })
 it('rejects members before touching any account',async()=>{mocks.role='member';await expect(deleteMember(target)).rejects.toThrow('Acesso negado');expect(mocks.deleteUser).not.toHaveBeenCalled()})
 it('protects the current administrator',async()=>{expect((await deleteMember(mocks.userId)).success).toBe(false);expect(mocks.deleteUser).not.toHaveBeenCalled()})
 it('protects other administrators even with a forged direct action request',async()=>{mocks.targetRole='admin';expect((await deleteMember(target)).success).toBe(false);expect(mocks.deleteUser).not.toHaveBeenCalled()})
 it('rejects invalid identifiers',async()=>{expect((await deleteMember('invalid')).success).toBe(false);expect(mocks.deleteUser).not.toHaveBeenCalled()})
 it('invalidates member lists only after confirmed removal',async()=>{expect(await deleteMember(target)).toEqual({success:true});expect(mocks.deleteUser).toHaveBeenCalledWith(target);expect(mocks.revalidate).toHaveBeenCalledWith('/admin/members');expect(mocks.revalidate).toHaveBeenCalledWith('/admin/reports')})
 it('does not report success when the removal is refused',async()=>{mocks.deleteUser.mockResolvedValue({error:{message:'Refused'}});expect((await deleteMember(target)).error).toBe('Refused');expect(mocks.revalidate).not.toHaveBeenCalled()})
 it('never calls an outside endpoint with a shared secret',async()=>{await deleteMember(target);await createMember(form('novo_aluno','senha-bem-forte-123'));expect(mocks.fetch).not.toHaveBeenCalled()})
 it('creates new accounts as members only',async()=>{expect(await createMember(form('novo_aluno','senha-bem-forte-123'))).toEqual({success:true});expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({role:'member',username:'novo_aluno'}),{onConflict:'id'})})
 it('refuses to create a member when a non-admin asks',async()=>{mocks.role='member';await expect(createMember(form('novo_aluno','senha-bem-forte-123'))).rejects.toThrow('Acesso negado');expect(mocks.createUser).not.toHaveBeenCalled()})
 it('refuses a taken username',async()=>{mocks.existingUsername={id:'x'};expect((await createMember(form('novo_aluno','senha-bem-forte-123'))).success).toBe(false);expect(mocks.createUser).not.toHaveBeenCalled()})
})
