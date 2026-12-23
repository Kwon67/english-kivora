import {
  Home, BookOpen, MessageSquare, Settings2, Brain, LayoutDashboard, Users, Package,
  FileText, Wand2,
  type LucideIcon,
} from 'lucide-react'

export type WorkspaceDestination = {
  href: string
  label: string
  /** The same place in the dock, where five names share one line. */
  short?: string
  description: string
  icon: LucideIcon
  children?: string[]
}
export type WorkspaceNavigationGroup = { label: string; items: WorkspaceDestination[] }

/**
 * Menu do aluno: cinco lugares, sem nada para escolher além do que o plano já escolheu.
 *
 * As outras telas continuam existindo e acendem o item que as contém (children): o aluno chega
 * nelas por dentro do Início, da Trilha ou da Conta, não por um menu de catorze entradas.
 */
export const learningNavigation: WorkspaceNavigationGroup[] = [
  { label: 'Seu inglês', items: [
    { href: '/home', label: 'Início', description: 'O plano de hoje e o próximo passo', icon: Home, children: ['/today', '/blitz', '/continuar'] },
    { href: '/review', label: 'Revisão', description: 'As frases que estão escapando voltam aqui', icon: Brain, children: ['/problem-words'] },
    { href: '/courses', label: 'Trilha', description: 'Seu caminho do A1 ao C2', icon: BookOpen, children: ['/study', '/exam', '/practice-path', '/explore'] },
    { href: '/tutor', label: 'Conversar', description: 'Inglês em situações reais', icon: MessageSquare },
    { href: '/settings', label: 'Conta', description: 'Perfil, progresso e ajustes', icon: Settings2, children: ['/profile', '/history', '/library', '/dictionary', '/add'] },
  ] },
]
export const administrationNavigation: WorkspaceNavigationGroup[] = [
  { label: 'Gerenciar', items: [
    { href: '/admin/dashboard', label: 'Visão geral', short: 'Geral', description: 'Atividade e desempenho', icon: LayoutDashboard, children: ['/admin'] },
    { href: '/admin/members', label: 'Membros', description: 'Alunos e permissões', icon: Users },
    { href: '/admin/packs', label: 'Conteúdo', description: 'Packs, frases e organização', icon: Package },
    { href: '/admin/reports', label: 'Relatórios', description: 'Análise e exportação', icon: FileText },
  ] },
  { label: 'Ferramentas', items: [
    { href: '/generate', label: 'Gerador IA', description: 'Criar material de estudo', icon: Wand2 },
  ] },
]
export function destinationIsActive(pathname: string, destination: WorkspaceDestination) {
  const matches = (href: string) => pathname === href || pathname.startsWith(`${href}/`)
  if (destination.href === '/admin/dashboard') return pathname === '/admin' || matches(destination.href)
  return matches(destination.href) || Boolean(destination.children?.some(matches))
}
export const learningPrimary = learningNavigation[0].items
export const adminPrimary = administrationNavigation[0].items.slice(0, 4)
