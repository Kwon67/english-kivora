'use client'

import MFAEnrollment from '@/features/auth/components/MFAEnrollment'
import PushNotificationPreference from '@/features/profile/components/PushNotificationPreference'
import SoundPreference from '@/features/profile/components/SoundPreference'
import WeeklyReportPreference from '@/features/profile/components/WeeklyReportPreference'

type MFAFactor = {
  id: string
  status: string
  friendly_name?: string
}

type ProfileAccountSettingsProps = {
  initialWeeklyReportEnabled: boolean
  initialFactors: MFAFactor[]
  publicVapidKey: string | null
}

export default function ProfileAccountSettings({
  initialWeeklyReportEnabled,
  initialFactors,
  publicVapidKey,
}: ProfileAccountSettingsProps) {
  return (
    <>
      <section id="preferences" className="gm-settings-group" aria-labelledby="preferences-title">
        <h2 id="preferences-title" className="gm-h2">Notificações</h2>
        <div className="gm-settings-list">
          <WeeklyReportPreference initialEnabled={initialWeeklyReportEnabled} embedded />
          <PushNotificationPreference publicVapidKey={publicVapidKey} />
        </div>
      </section>

      <section id="sounds" className="gm-settings-group" aria-labelledby="sounds-title">
        <h2 id="sounds-title" className="gm-h2">Sons</h2>
        <div className="gm-settings-list">
          <SoundPreference />
        </div>
      </section>

      <section id="security" className="gm-settings-group" aria-labelledby="security-title">
        <h2 id="security-title" className="gm-h2">Segurança</h2>
        <div className="gm-settings-list">
          <MFAEnrollment initialFactors={initialFactors} />
        </div>
      </section>
    </>
  )
}
