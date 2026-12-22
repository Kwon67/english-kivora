'use client'

import WorkspaceNavigation from '@/components/navigation/WorkspaceNavigation'
import type { KivoraCharacterId } from '@/features/profile/characters/characters'
import { useKeyboardOpen } from '@/hooks/useKeyboardOpen'

/** Rendered only after AdminChrome's existing server-side role check. */
export default function AdminSidebarClient({ username, character }: { username: string; character?: KivoraCharacterId | null }) {
  useKeyboardOpen()
  return <WorkspaceNavigation username={username} character={character} isAdmin workspace="admin" />
}
