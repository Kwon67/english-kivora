'use client'
import CharacterLife from '@/features/profile/components/CharacterLife'
import type { ReactNode } from 'react'
export function Life({ still, children }: { still: boolean; children: ReactNode }) {
  return still ? <span className="kv-life">{children}</span> : <CharacterLife className="kv-life" idle entrance="greet" entranceDelay={1}>{children}</CharacterLife>
}
