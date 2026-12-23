import '@/features/admin/components/admin.css'
import WorkspaceMotion from '@/components/motion/WorkspaceMotion'
import RootState from '@/components/layout/RootState'
import { Suspense } from 'react'
import { AdminSidebar, AdminSidebarFallback } from '@/components/layout/AdminChrome'

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div data-kivora-workspace="admin" className="premium-app premium-app-with-nav stitch-mobile-nav-pad min-h-[100svh] min-w-0 max-w-full bg-bg-primary">
        <RootState name="workspace" value="admin" />
        <RootState name="nav" />
        <Suspense fallback={<AdminSidebarFallback />}>
          <AdminSidebar />
        </Suspense>

        <main id="main-content" className="relative isolate mx-auto w-full min-w-0 bg-bg-primary font-body text-brand-dark"><WorkspaceMotion>{children}</WorkspaceMotion></main>
    </div>
  )
}
