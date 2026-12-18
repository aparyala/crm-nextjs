import type { ReactNode } from 'react'
import { AppSidebar } from './app-sidebar'

/** Sidebar + page area (Vue: Layouts/DesktopLayout.vue). */
export function DesktopLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-screen w-screen">
      <AppSidebar />
      <main className="flex h-full flex-1 flex-col overflow-auto bg-surface-base">{children}</main>
    </div>
  )
}
