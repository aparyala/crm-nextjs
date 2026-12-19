import type { ComponentType, SVGProps } from 'react'
import { House, LayoutDashboard } from 'lucide-react'
import {
  ContactsIcon,
  DealsIcon,
  LeadsIcon,
  NoteIcon,
  OrganizationsIcon,
  PhoneIcon,
  TaskIcon,
} from '@/components/icons/crm-icons'

/**
 * The sidebar items, in the same order as the Vue app (frontend/src/utils/navigation.js).
 *
 * `migrated` says whether the page exists in this app yet. While the migration runs,
 * an item that isn't migrated links to the same page in the Vue app, so the
 * sidebar always works (see docs/MIGRATION_PLAN.md §1). Flip it to true in the
 * same change that adds the page.
 */
export interface NavigationItem {
  /** Vue route name, also the label (translated with __()). */
  route: string
  label: string
  /** Path inside the CRM, same in both apps. */
  path: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
  desktopOnly?: boolean
  migrated: boolean
}

export const navigationItems: NavigationItem[] = [
  { route: 'Home', label: 'Home', path: '/', icon: House, desktopOnly: true, migrated: false },
  {
    route: 'Dashboard',
    label: 'Dashboard',
    path: '/dashboard',
    icon: LayoutDashboard,
    desktopOnly: true,
    migrated: false,
  },
  { route: 'Leads', label: 'Leads', path: '/leads', icon: LeadsIcon, migrated: false },
  { route: 'Deals', label: 'Deals', path: '/deals', icon: DealsIcon, migrated: false },
  { route: 'Contacts', label: 'Contacts', path: '/contacts', icon: ContactsIcon, migrated: false },
  {
    route: 'Organizations',
    label: 'Organizations',
    path: '/organizations',
    icon: OrganizationsIcon,
    migrated: false,
  },
  { route: 'Notes', label: 'Notes', path: '/notes', icon: NoteIcon, migrated: false },
  { route: 'Tasks', label: 'Tasks', path: '/tasks', icon: TaskIcon, migrated: false },
  { route: 'Call Logs', label: 'Call Logs', path: '/call-logs', icon: PhoneIcon, migrated: false },
]

/** Where the Vue app is served. Only used for pages not migrated yet. */
export const VUE_APP_BASE = process.env.NEXT_PUBLIC_VUE_APP_BASE || '/crm'

export function vueAppHref(path: string) {
  return path === '/' ? `${VUE_APP_BASE}/` : `${VUE_APP_BASE}${path}`
}

/** Whether `pathname` (without basePath) is inside this nav item's section. */
export function isActiveItem(item: NavigationItem, pathname: string) {
  if (item.path === '/') return pathname === '/'
  return pathname === item.path || pathname.startsWith(`${item.path}/`)
}
