'use client'

import type { ReactNode } from 'react'
import AdminSectionHeader from '@/features/admin/components/AdminSectionHeader'

export default function MembersHeader({ totalMembers, action }: { totalMembers: number; action?: ReactNode }) {
  return <AdminSectionHeader
    breadcrumb={[{ label: 'Admin', href: '/admin/dashboard' }, { label: 'Membros' }]} title="Quem estuda" emphasis="com você"
    description="Acompanhe seus alunos e gerencie os acessos ao programa."
    accentLabel={`${totalMembers} cadastrados`} action={action}
  />
}
