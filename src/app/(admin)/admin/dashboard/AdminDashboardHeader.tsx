'use client'

import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import AdminSectionHeader from '@/features/admin/components/AdminSectionHeader'
import AdminDashboardRealtime from './AdminDashboardRealtime'
import AdminLiveBadge from './AdminLiveBadge'

export default function AdminDashboardHeader({ todayLabel }: { todayLabel: string }) {
  return <>
    <AdminDashboardRealtime />
    <AdminSectionHeader
      breadcrumb={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Visão geral' }]} title="Visão geral"
      description="Acompanhe a atividade dos alunos e as tarefas do dia."
      accentLabel={todayLabel} metadata={<AdminLiveBadge />}
      action={<>
        <Link href="/admin/assign" className="g-pill">Atribuir tarefa<ArrowRight size={17} aria-hidden="true" /></Link>
        <Link href="/admin/reports" className="gm-link">Ver relatórios</Link>
      </>}
    />
  </>
}
