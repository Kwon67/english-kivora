export const metricsKey = 'kivora:metrics:v1'

export function metricsAllowed() {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(metricsKey) === 'yes'
  } catch {
    return false
  }
}

export function watchMetrics(change: () => void) {
  const listener = (event: StorageEvent) => {
    if (event.key === metricsKey || event.key === null) change()
  }
  window.addEventListener('storage', listener)
  return () => window.removeEventListener('storage', listener)
}
