'use client'

import Link from '@/components/navigation/WorkspaceLink'

const areas = [
  { href: '/settings', label: 'Preferências e segurança', key: 'settings' as const },
  { href: '/library', label: 'Biblioteca', key: 'library' as const },
]

/** Two quiet links between the account areas; the current one carries the ink underline. */
export default function AccountAreaNav({ activeArea }: { activeArea: 'settings' | 'library' }) {
  return (
    <nav aria-label="Área da conta" className="gm-tabs gm-account-nav">
      {areas.map((area) => (
        <Link key={area.href} href={area.href} aria-current={activeArea === area.key ? 'page' : undefined}>
          {area.label}
        </Link>
      ))}
    </nav>
  )
}
