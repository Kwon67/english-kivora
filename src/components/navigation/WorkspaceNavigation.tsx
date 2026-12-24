'use client'

import { useActionState, useRef, useState, type CSSProperties } from 'react'
import { usePathname } from 'next/navigation'
import { Check, ChevronDown, ChevronRight, X, LogOut, Menu, MoreHorizontal, ArrowLeftRight, BookA, ChartNoAxesColumn, FolderOpen, Settings2, UserRound } from 'lucide-react'
import { logoutAction } from '@/app/actions'
import BrandMark from '@/components/ui/BrandMark'
import WorkspaceLink from './WorkspaceLink'
import { learningNavigation, administrationNavigation, learningPrimary, adminPrimary, destinationIsActive, type WorkspaceDestination } from '@/lib/workspaceNavigation'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/shadcn/dropdown-menu'
import { Sheet, SheetClose, SheetContent, SheetHeader, SheetTitle, SheetDescription, SheetTrigger } from '@/components/shadcn/sheet'
import { trackUxEvent } from '@/lib/uxAnalytics'
import CharacterAvatar from '@/features/profile/components/CharacterAvatar'
import type { KivoraCharacterId } from '@/features/profile/characters/characters'
import { stagger } from '@/lib/stagger'

/** O retrato no topo está em toda tela: por ele, cada área da conta fica a dois toques, inclusive o dicionário no meio do estudo. */
const accountAreas = [
  { href: '/dictionary', label: 'Dicionário', icon: BookA },
  { href: '/library', label: 'Minha coleção', icon: FolderOpen },
  { href: '/history', label: 'Meu progresso', icon: ChartNoAxesColumn },
  { href: '/profile', label: 'Meu perfil', icon: UserRound },
  { href: '/settings', label: 'Minha conta', icon: Settings2 },
]

export default function WorkspaceNavigation({ username, character, isAdmin, workspace = 'learning' }: {
  username: string
  /** The person's Kivora character; without one the initial stands in. */
  character?: KivoraCharacterId | null
  isAdmin: boolean
  workspace?: 'learning' | 'admin'
}) {
  const pathname = usePathname()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [logoutState, logoutFormAction, logoutPending] = useActionState(logoutAction, undefined)
  const drawerTrigger = useRef<HTMLButtonElement | null>(null)
  const admin = workspace === 'admin'
  const groups = admin ? administrationNavigation : learningNavigation
  const primary = admin ? adminPrimary : learningPrimary
  const overflow = groups.map(group => ({ ...group, items: group.items.filter(item => !primary.some(p => p.href === item.href)) })).filter(group => group.items.length)
  const moreActive = overflow.some(group => group.items.some(item => destinationIsActive(pathname, item)))
  const currentDestination = groups.flatMap(group => group.items).find(item => destinationIsActive(pathname, item))
  // The drawer reads as one cascade across its groups: each heading follows the last item of the group above.
  const menuDelay = (groupIndex: number) => Math.min(480, 120 + groups.slice(0, groupIndex).reduce((total, group) => total + Math.min(group.items.length, 8) + 1, 0) * 40)
  const initials = username.trim().charAt(0).toUpperCase() || 'K'
  const portrait = character
    ? <CharacterAvatar character={character} className="workspace-account-initial" />
    : <span className="workspace-account-initial" aria-hidden="true">{initials}</span>
  const navigate = (item: WorkspaceDestination) => {
    setDrawerOpen(false)
    trackUxEvent('nav_click', { href: item.href, label: item.label })
  }
  const switchHref = admin ? '/home' : '/admin/dashboard'
  const switchLabel = admin ? 'Espaço de aprendizado' : 'Administração'

  function destination(item: WorkspaceDestination, compact = false) {
    const Icon = item.icon
    return <WorkspaceLink href={item.href} className={compact ? 'workspace-dock-link' : 'workspace-navigation-link'} aria-current={destinationIsActive(pathname, item) ? 'page' : undefined} onNavigate={() => navigate(item)}>
      <Icon size={compact ? 21 : 19} strokeWidth={1.5} aria-hidden="true" />
      <span>{compact ? item.short ?? item.label : item.label}</span>
    </WorkspaceLink>
  }

  return <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
    <header className="workspace-navigation" data-testid="workspace-navigation" data-workspace={workspace}>
      <span className="workspace-veil" aria-hidden="true" />
      <a href="#main-content" className="workspace-skip-link">Pular para o conteúdo</a>
      <div className="workspace-navigation-bar">
        <WorkspaceLink href={admin ? '/admin/dashboard' : '/home'} className="workspace-navigation-brand" aria-label={admin ? 'Kivora — administração' : 'Kivora — início'}>
          <BrandMark compact />
        </WorkspaceLink>
        <nav className="workspace-desktop-navigation" aria-label={admin ? 'Administração' : 'Navegação principal'} {...stagger({ variant: 'pop', delay: 80, step: 40 })}>
          {primary.map(item => <div key={item.href}>{destination(item)}</div>)}
          {overflow.length > 0 && <DropdownMenu>
            <DropdownMenuTrigger asChild><button className="workspace-navigation-link" data-current={moreActive || undefined}>Mais <ChevronDown size={16} aria-hidden="true" /></button></DropdownMenuTrigger>
            <DropdownMenuContent className="workspace-navigation-popup" align="end" sideOffset={10} {...stagger({ delay: 60, step: 40, duration: 420 })}>
              {overflow.map(group => <DropdownMenuGroup key={group.label}>
                <DropdownMenuLabel>{group.label}</DropdownMenuLabel>
                {group.items.map(item => <DropdownMenuItem key={item.href} asChild>
                  <WorkspaceLink href={item.href} className="workspace-menu-destination" aria-current={destinationIsActive(pathname, item) ? 'page' : undefined} onNavigate={() => navigate(item)}>
                    <item.icon size={19} aria-hidden="true" /><span><strong>{item.label}</strong>{item.description && <small>{item.description}</small>}</span>
                  </WorkspaceLink>
                </DropdownMenuItem>)}
              </DropdownMenuGroup>)}
            </DropdownMenuContent>
          </DropdownMenu>}
        </nav>
        <div className="workspace-navigation-account">
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild><button className="workspace-account-trigger" aria-label="Abrir opções da conta">{portrait}<ChevronDown size={14} aria-hidden="true" /></button></DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="workspace-navigation-popup workspace-account-popup" sideOffset={12} collisionPadding={16} {...stagger({ delay: 60, step: 40, duration: 420 })}>
              <DropdownMenuLabel className="workspace-account-heading">
                {portrait}
                <span className="workspace-account-identity"><small>SUA CONTA</small><strong title={username}>{username}</strong></span>
              </DropdownMenuLabel>
              {(admin ? accountAreas.slice(-1) : accountAreas).map(area => <DropdownMenuItem key={area.href} asChild><WorkspaceLink href={area.href}><span className="workspace-account-item-icon"><area.icon size={18} aria-hidden="true" /></span><span>{area.label}</span><ChevronRight size={15} aria-hidden="true" className="workspace-account-item-arrow" /></WorkspaceLink></DropdownMenuItem>)}
              {isAdmin && <DropdownMenuItem asChild><WorkspaceLink href={switchHref} className="workspace-account-switch"><span className="workspace-account-item-icon"><ArrowLeftRight size={18} aria-hidden="true" /></span><span>{switchLabel}</span><ChevronRight size={15} aria-hidden="true" className="workspace-account-item-arrow" /></WorkspaceLink></DropdownMenuItem>}
              <DropdownMenuSeparator />
              <form action={logoutFormAction} aria-busy={logoutPending}>
                {/* Keep the form mounted until the browser dispatches its submit event. */}
                <DropdownMenuItem asChild disabled={logoutPending} onSelect={event => event.preventDefault()}>
                  <button type="submit" className="workspace-account-logout w-full" disabled={logoutPending}>
                    <span className="workspace-account-item-icon"><LogOut size={18} aria-hidden="true" /></span>{logoutPending ? 'Saindo…' : 'Sair da conta'}
                  </button>
                </DropdownMenuItem>
                {logoutState?.error && <p role="alert" className="max-w-64 px-2 py-2 text-sm text-error">{logoutState.error}</p>}
              </form>
            </DropdownMenuContent>
          </DropdownMenu>
          <SheetTrigger asChild><button onClick={event => { drawerTrigger.current = event.currentTarget }} className="workspace-navigation-menu" aria-label={admin ? 'Abrir menu administrativo' : 'Abrir menu de navegação'}><span className="workspace-menu-caption">Menu</span><Menu size={22} strokeWidth={1.5} /></button></SheetTrigger>
        </div>
      </div>

    </header>
    <nav className="stitch-mobile-nav workspace-navigation-dock" aria-label="Navegação rápida">
      <span className="workspace-veil" aria-hidden="true" />
      <div className="workspace-dock-items" {...stagger({ variant: 'pop', delay: 120, step: 45 })}>
        {primary.map(item => <div key={item.href}>{destination(item, true)}</div>)}
        {overflow.length > 0 && <SheetTrigger asChild><button onClick={event => { drawerTrigger.current = event.currentTarget }} className="workspace-dock-link" aria-label="Abrir mais opções" data-current={moreActive || undefined}><MoreHorizontal size={21} strokeWidth={1.5} /><span>Mais</span></button></SheetTrigger>}
      </div>
    </nav>
    <SheetContent side="right" data-workspace={workspace} className="workspace-navigation-sheet"
      showCloseButton={false}
      onCloseAutoFocus={event => { event.preventDefault(); drawerTrigger.current?.focus() }}>
      <SheetHeader>
        <SheetTitle>{admin ? 'Administração' : 'Seu espaço'}</SheetTitle>
        <SheetDescription>
          {currentDestination ? `Página atual · ${currentDestination.label}` : 'Escolha uma área'}
        </SheetDescription>
        <SheetClose className="learner-menu-close" aria-label="Fechar menu">
          <X size={19} aria-hidden="true" />
        </SheetClose>
      </SheetHeader>
      <nav aria-label="Todas as áreas" className="workspace-navigation-groups">
        {groups.map((group, index) => (
          <section key={group.label} style={{ '--stagger-delay': `${menuDelay(index)}ms` } as CSSProperties}>
            <h2>{group.label}</h2>
            <ul {...stagger({ variant: 'slide', step: 40, delay: menuDelay(index) + 40, max: 7 })}>
              {group.items.map(item => {
                const active = destinationIsActive(pathname, item)
                const Icon = item.icon
                return (
                  <li key={item.href}>
                    <WorkspaceLink href={item.href} className="workspace-menu-destination" aria-current={active ? 'page' : undefined} onNavigate={() => navigate(item)}>
                      <span className="learner-menu-icon"><Icon size={19} strokeWidth={1.6} aria-hidden="true" /></span>
                      <span><strong>{item.label}</strong>{item.description && <small>{item.description}</small>}</span>
                      {active ? <Check size={16} aria-hidden="true" /> : <ChevronRight size={15} aria-hidden="true" />}
                    </WorkspaceLink>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </nav>
      {isAdmin && <WorkspaceLink className="workspace-switch-link" href={switchHref} onNavigate={() => setDrawerOpen(false)}><span className="learner-menu-icon" aria-hidden="true"><ArrowLeftRight size={18} /></span><span>{switchLabel}</span><ChevronRight size={15} aria-hidden="true" /></WorkspaceLink>}
    </SheetContent>
  </Sheet>
}
