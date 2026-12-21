'use client'

import { usePathname } from 'next/navigation'
import BrandMark from '@/components/ui/BrandMark'
import { useUIStore } from '@/store/uiStore'
import WorkspaceNavigation from '@/components/navigation/WorkspaceNavigation'
import type { LearnerProfile } from '@/features/profile/lib/learnerProfile'
import type { NavbarProfile } from './Navbar'

export default function NavbarClient({ profile, learner }: { profile: NavbarProfile; learner?: LearnerProfile }) {
  const pathname = usePathname()
  const isZenMode = useUIStore(state => state.isZenMode)
  if (isZenMode) return null
  if (pathname === '/onboarding') {
    return <header className="workspace-navigation"><div className="workspace-navigation-bar"><BrandMark showSubtitle={false} /></div></header>
  }
  return <WorkspaceNavigation username={learner?.name || profile.username || 'Estudante'} character={learner?.character} isAdmin={profile.role === 'admin'} />
}
