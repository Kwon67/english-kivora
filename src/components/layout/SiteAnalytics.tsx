'use client'

import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next'

/** Campaign tags are worth keeping; every other query value (share tokens, debug switches) stays out of the record. */
const kept = /^utm_/

function clean(event: BeforeSendEvent): BeforeSendEvent {
  const url = new URL(event.url)
  for (const key of Array.from(url.searchParams.keys())) if (!kept.test(key)) url.searchParams.delete(key)
  url.hash = ''
  return { ...event, url: url.toString() }
}

/**
 * Vercel Web Analytics: page views and a few named events, cookieless, and nothing is sent in development.
 * The URL is trimmed before it leaves the browser so a preview share link or a test switch never lands in the data.
 */
export default function SiteAnalytics() {
  return <Analytics beforeSend={clean} />
}
