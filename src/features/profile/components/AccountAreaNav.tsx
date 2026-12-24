'use client'

import Link from '@/components/navigation/WorkspaceLink'

const areas = [
  { href: '/settings', label: 'Ajustes', key: 'settings' as const },
  { href: '/profile', label: 'Perfil', key: 'profile' as const },
  { href: '/history', label: 'Progresso', key: 'history' as const },
  { href: '/library', label: 'Coleção', key: 'library' as const },
  { href: '/dictionary', label: 'Dicionário', key: 'dictionary' as const },
]

/**
 * Quiet links between the five account areas (the menu only lists Conta); the current one carries the ink underline.
 * Every area shows it, and it wraps instead of scrolling sideways, so no area is ever off the screen.
 */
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
