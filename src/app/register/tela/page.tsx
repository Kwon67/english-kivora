import { DashboardLayoutWrapper } from '@/components/layout/DashboardLayoutWrapper'
import OnboardingClient from '@/features/onboarding/components/OnboardingClient'
import type { OnboardingWizardStep } from '@/features/onboarding/lib/onboardingStatus'
import WorkspaceMotion from '@/components/motion/WorkspaceMotion'
import BrandMark from '@/components/ui/BrandMark'
import Pack from './Pack'
export const dynamic = 'force-dynamic'
export default async function P({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  const { v } = await searchParams
  return <DashboardLayoutWrapper>
    <header className="workspace-navigation"><div className="workspace-navigation-bar"><BrandMark showSubtitle={false} /></div></header>
    <main id="main-content" className="relative isolate mx-auto w-full min-w-0 bg-bg-primary font-body text-brand-dark"><WorkspaceMotion>
    {v === 'pack' ? <Pack /> : <OnboardingClient initialStep={(v ?? 'welcome') as OnboardingWizardStep} initialName="Bruce" initialCharacter="capivara" />}
    </WorkspaceMotion></main>
  </DashboardLayoutWrapper>
}
