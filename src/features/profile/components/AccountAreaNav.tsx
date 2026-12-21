'use client'

import Link from '@/components/navigation/WorkspaceLink'

const areas = [
  { href: '/profile', label: 'Perfil', key: 'profile' as const },
  { href: '/settings', label: 'Preferências e segurança', key: 'settings' as const },
  { href: '/history', label: 'Progresso', key: 'history' as const },
  { href: '/library', label: 'Biblioteca', key: 'library' as const },
  { href: '/dictionary', label: 'Dicionário', key: 'dictionary' as const },
]

/** Quiet links between the account areas (the menu only lists Conta); the current one carries the ink underline. */
export default function AccountAreaNav({ activeArea }: { activeArea: (typeof areas)[number]['key'] }) {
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
