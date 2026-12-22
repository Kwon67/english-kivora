'use client'

import { useEffect } from 'react'
import type { KivoraCharacterId } from '@/features/profile/characters/characters'
import { MATE_COOKIE } from '@/lib/mateCookie'

/** Leaves the learner's character where the next loading screen can find it before anything else has loaded. */
export default function RememberMate({ character }: { character: KivoraCharacterId }) {
  useEffect(() => {
    document.cookie = `${MATE_COOKIE}=${character}; path=/; max-age=31536000; samesite=lax`
  }, [character])
  return null
}
