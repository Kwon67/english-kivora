import type { LucideIcon } from 'lucide-react'
import type { LearningTone, StatusTone } from '@/lib/learningTones'

/**
 * One figure of an admin summary, drawn like the learner screens' numbers: a small label over a serif value on the
 * hairline. The icon and tone stay in the signature for older callers; the minimal row shows neither.
 */
export default function AdminMetric({
  label,
  value,
}: {
  label: string
  value: string | number
  icon?: LucideIcon
  tone?: LearningTone | StatusTone
}) {
  return (
    <div className="gm-admin-metric">
      <span className="gm-admin-metric-label">{label}</span>
      <span className="gm-admin-metric-value">{value}</span>
    </div>
  )
}
