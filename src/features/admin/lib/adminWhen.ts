import { formatAppDate, formatAppTime, getAppDateString, shiftAppDate } from '@/lib/timezone'

/** "hoje, 14:20", "ontem, 19:51", "2 de dez" or, from another year, "2 de dez de 2025". Read faster than a full date. */
export function adminWhen(value: string | Date, now: Date = new Date()) {
  const date = new Date(value)
  const day = getAppDateString(date)
  const today = getAppDateString(now)
  if (day === today) return `hoje, ${formatAppTime(date)}`
  if (day === shiftAppDate(today, -1)) return `ontem, ${formatAppTime(date)}`
  const sameYear = day.slice(0, 4) === today.slice(0, 4)
  return formatAppDate(date, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) }).replaceAll('.', '')
}
