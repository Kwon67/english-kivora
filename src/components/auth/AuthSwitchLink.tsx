'use client'

import Link from 'next/link'
import type { ComponentProps } from 'react'

/**
 * A link between login and sign-up. It asks for the shared morph, and marks the page so the next one arrives already
 * in place instead of replaying its entrance under the morph.
 */
export default function AuthSwitchLink({ onClick, ...props }: Omit<ComponentProps<typeof Link>, 'transitionTypes'>) {
  return <Link {...props} transitionTypes={['kivora-auth-switch']} onClick={event => {
    onClick?.(event)
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (!('startViewTransition' in document) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    document.documentElement.dataset.authSwitch = String(Date.now())
  }} />
}
