import NavbarClient from '@/components/layout/NavbarClient'
import type { LearnerProfile } from '@/features/profile/lib/learnerProfile'
import type { Profile } from '@/types/database.types'

export type NavbarProfile = Pick<Profile, 'username' | 'role'>

interface NavbarProps {
  profile: NavbarProfile
  learner?: LearnerProfile
}

export default function Navbar({ profile, learner }: NavbarProps) {
  return <NavbarClient profile={profile} learner={learner} />
}
