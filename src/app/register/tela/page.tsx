import { DashboardLayoutWrapper } from '@/components/layout/DashboardLayoutWrapper'
import WorkspaceNavigation from '@/components/navigation/WorkspaceNavigation'
import AccountAreaNav from '@/features/profile/components/AccountAreaNav'
import ProfileEditor from '@/features/profile/components/ProfileEditor'
import OnboardingClient from '@/features/onboarding/components/OnboardingClient'
import WorkspaceMotion from '@/components/motion/WorkspaceMotion'
import { LockKeyhole } from 'lucide-react'
export const dynamic = 'force-dynamic'
export default async function P({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const { v } = await searchParams
  return <DashboardLayoutWrapper>
    <WorkspaceNavigation username="Bruce" character={v === 'sem' ? null : 'capivara'} isAdmin />
    <main id="main-content" className="relative isolate mx-auto w-full min-w-0 bg-bg-primary font-body text-brand-dark"><WorkspaceMotion>
    {v === 'intro' ? <OnboardingClient initialStep="profile" initialName="Bruce" initialCharacter="tucano" /> :
    <div className="gm gm-settings kv-profile" data-granola="profile">
      <header><p className="gm-eyebrow">Conta</p><h1 className="gm-display">Seu <em>perfil.</em></h1><p className="gm-sub">Seu nome e o personagem que estuda com você. Troque quando quiser.</p><p className="gm-ob-meta kv-profile-private"><LockKeyhole size={15} strokeWidth={1.75} aria-hidden />Só você vê o seu perfil</p></header>
      <AccountAreaNav activeArea="profile" />
      <ProfileEditor initialName="Bruce" initialCharacter="capivara" saved />
    </div>}</WorkspaceMotion></main>
  </DashboardLayoutWrapper>
}
