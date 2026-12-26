'use client'

import { useSyncExternalStore } from 'react'
import { metricsAllowed, watchMetrics } from '@/lib/metricsConsent'
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next'

function clean(event: BeforeSendEvent): BeforeSendEvent | null {
  if (!metricsAllowed()) return null
  const url = new URL(event.url)
  url.search = ''
  url.hash = ''
  return { ...event, url: url.toString() }
}

/**
 * Vercel Web Analytics: page views and a few named events, cookieless, and nothing is sent in development.
 * The URL is trimmed before it leaves the browser so a preview share link or a test switch never lands in the data.
 */
export default function SiteAnalytics() {
  if (!useSyncExternalStore(watchMetrics, metricsAllowed, () => false)) return null
  return <Analytics beforeSend={clean} />
}
