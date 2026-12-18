'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react'
import { useEffect } from 'react'
import { isActiveItem, navigationItems, vueAppHref, type NavigationItem } from '@/config/navigation'
import { cn } from '@/lib/utils/cn'
import { useSidebar } from '@/stores/sidebar'
import { UserMenu } from './user-menu'

/**
 * The desktop sidebar (Vue: Layouts/AppSidebar.vue).
 *
 * Built so far: the navigation items, the collapse toggle (same localStorage key as
 * the Vue app) and the user menu. Still to come, each with the feature it belongs to
 * (see docs/MIGRATION_AUDIT.md): Search (command palette), Notifications, Flow,
 * public and pinned saved views, the notice stack and Feedback.
 */
export function AppSidebar() {
  const pathname = usePathname()
  const collapsed = useSidebar((s) => s.collapsed)
  const hydrate = useSidebar((s) => s.hydrate)
  const toggle = useSidebar((s) => s.toggle)

  useEffect(() => hydrate(), [hydrate])

  return (
    <aside
      className={cn(
        'relative flex h-full shrink-0 flex-col border-r border-outline-gray-1 bg-surface-gray-1 p-2 transition-[width] duration-200 ease-in-out',
        collapsed ? 'w-12' : 'w-56',
      )}
      aria-label={__('Main navigation')}
    >
      <nav className="-mx-2 mt-2 flex flex-1 flex-col gap-1 overflow-y-auto px-2">
        {navigationItems.map((item) => (
          <SidebarLink
            key={item.route}
            item={item}
            active={isActiveItem(item, pathname)}
            collapsed={collapsed}
          />
        ))}
      </nav>

      <div className="mt-auto flex flex-col gap-2 pt-2">
        <button
          type="button"
          onClick={toggle}
          className="flex h-7 items-center gap-2 rounded-4 px-2 text-sm text-ink-gray-7 hover:bg-surface-gray-2"
          aria-label={collapsed ? __('Expand sidebar') : __('Collapse sidebar')}
        >
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
          {!collapsed && <span className="truncate">{__('Collapse')}</span>}
        </button>
        <UserMenu collapsed={collapsed} />
      </div>
    </aside>
  )
}

function SidebarLink({
  item,
  active,
  collapsed,
}: {
  item: NavigationItem
  active: boolean
  collapsed: boolean
}) {
  const Icon = item.icon
  const label = __(item.label)
  const className = cn(
    'flex h-7 shrink-0 items-center gap-2 rounded-4 px-2 text-sm text-ink-gray-8 transition-colors hover:bg-surface-gray-2',
    active && 'bg-surface-base shadow-sm hover:bg-surface-base',
  )
  const content = (
    <>
      <Icon className="size-4 shrink-0 text-ink-gray-7" />
      <span className={cn('truncate', collapsed && 'sr-only')}>{label}</span>
    </>
  )

  // Pages not migrated yet open in the Vue app: a full page load, not client routing.
  return item.migrated ? (
    <Link href={item.path} className={className} title={collapsed ? label : undefined} aria-current={active ? 'page' : undefined}>
      {content}
    </Link>
  ) : (
    <a href={vueAppHref(item.path)} className={className} title={collapsed ? label : undefined}>
      {content}
    </a>
  )
}
