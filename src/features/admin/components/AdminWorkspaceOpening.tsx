import type { ComponentProps } from 'react'
import AdminSectionHeader from './AdminSectionHeader'

export default function AdminWorkspaceOpening(props: ComponentProps<typeof AdminSectionHeader>) {
  return <AdminSectionHeader {...props} />
}
