import { metricsAllowed } from '@/lib/metricsConsent'
import { track } from '@vercel/analytics'

type Props = Record<string, string | number | boolean>

/**
 * Landing events for Vercel Web Analytics. Cookieless, no personal data: only what was pressed and where.
 * Never throws, so a blocked or missing analytics script can't break a button.
 */
export function landingTrack(name: string, props?: Props) {
  try {
    if (metricsAllowed()) track(name, props)
  } catch {
    // Analytics is best effort.
  }
}
