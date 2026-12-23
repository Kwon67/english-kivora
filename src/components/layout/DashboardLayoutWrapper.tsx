'use client'

import { useEffect } from 'react'
import { usePathname } from 'next/navigation'
import RootState from '@/components/layout/RootState'
import { useUIStore } from '@/store/uiStore'
import { useKeyboardOpen } from '@/hooks/useKeyboardOpen'
import { clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function DashboardLayoutWrapper({
  children,
}: {
  children: React.ReactNode
}) {
  const pathname = usePathname()
  const isZenMode = useUIStore((state) => state.isZenMode)
  const isOnboardingWizard = pathname === '/onboarding'

  useEffect(() => {
    if (isZenMode) {
      document.documentElement.dataset.zenMode = '1'
    } else {
      delete document.documentElement.dataset.zenMode
    }

    return () => {
      delete document.documentElement.dataset.zenMode
    }
  }, [isZenMode])

  useEffect(() => {
    if (isOnboardingWizard) {
      document.documentElement.dataset.onboardingWizard = '1'
    } else {
      delete document.documentElement.dataset.onboardingWizard
    }

    return () => {
      delete document.documentElement.dataset.onboardingWizard
    }
  }, [isOnboardingWizard])

  useKeyboardOpen()

  return (
    <div data-kivora-workspace="learning" className={twMerge(
      clsx('premium-app min-h-screen min-h-[100svh] max-w-full min-w-0 bg-bg-primary', {
        'stitch-mobile-nav-pad premium-app-with-nav': !isZenMode && !isOnboardingWizard,
      })
    )}>
      <RootState name="workspace" value="learning" />
      {!isZenMode && !isOnboardingWizard && <RootState name="nav" />}
      {children}
    </div>
  )
}
