import Display from '@/components/ui/Display'
import { redirect } from 'next/navigation'
import { LockKeyhole } from 'lucide-react'
import AccountAreaNav from '@/features/profile/components/AccountAreaNav'
import ProfileEditor from '@/features/profile/components/ProfileEditor'
import { getOwnProfile } from '@/features/profile/lib/getOwnProfile'
import { readLearnerProfile, suggestCharacter, suggestProfileName } from '@/features/profile/lib/learnerProfile'
import { createClient } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'
export const revalidate = 0

export const metadata = {
  title: 'Seu perfil',
  description: 'Seu nome e seu personagem no Kivora.',
}

export default async function ProfilePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const account = await getOwnProfile(supabase, user.id)
  const profile = readLearnerProfile(user.user_metadata)

  return (
    <div className="gm gm-settings kv-profile" data-granola="profile">
      <header>
        <p className="gm-eyebrow">Conta</p>
        <Display>Seu <em>perfil.</em></Display>
        <p className="gm-sub">Seu nome e o personagem que estuda com você. Troque quando quiser.</p>
        <p className="gm-ob-meta kv-profile-private"><LockKeyhole size={15} strokeWidth={1.75} aria-hidden />Só você vê o seu perfil</p>
      </header>
      <AccountAreaNav activeArea="profile" />
      <ProfileEditor
        initialName={suggestProfileName(user.user_metadata, account?.username)}
        initialCharacter={profile.character ?? suggestCharacter(user.id)}
        saved={Boolean(profile.name && profile.character)}
      />
    </div>
  )
}
