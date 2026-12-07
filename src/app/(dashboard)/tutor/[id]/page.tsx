import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import TutorSession from '@/features/tutor/components/TutorSession'
import ProLock from '@/features/billing/components/ProLock'
import { getProAccess } from '@/features/billing/lib/proGate'

export default async function ScenarioDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  if (!user) redirect('/login')
  // The conversation itself is refused on the server for non-Pro members; this only shows why.
  if (!(await getProAccess(user.id)).pro) {
    return (
      <div className="gm" data-granola="tutor-locked">
        <ProLock feature="tutor" backHref="/tutor" backLabel="Ver as conversas" />
      </div>
    )
  }
  return <TutorSession key={`${user.id}:${id}`} userId={user.id} scenarioId={id} premiumSpeech={process.env.ELEVENLABS_TUTOR_ENABLED === 'true'} />
}
