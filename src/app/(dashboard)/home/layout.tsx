import type { ReactNode } from 'react'

export default function HomeLayout({ children }: { children: ReactNode }) {
  return <div className="learning-home">{children}</div>
}
