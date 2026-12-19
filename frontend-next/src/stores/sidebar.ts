'use client'

import { create } from 'zustand'

/**
 * Sidebar collapsed state. Same localStorage key and format as the Vue app
 * (`useStorage('isSidebarCollapsed', false)` stores "true"/"false"), so the choice
 * carries over between the two apps.
 */
export const SIDEBAR_STORAGE_KEY = 'isSidebarCollapsed'

interface SidebarState {
  collapsed: boolean
  hydrated: boolean
  hydrate: () => void
  toggle: () => void
}

export const useSidebar = create<SidebarState>((set, get) => ({
  collapsed: false,
  hydrated: false,
  hydrate() {
    if (get().hydrated) return
    set({ collapsed: window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true', hydrated: true })
  },
  toggle() {
    const collapsed = !get().collapsed
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(collapsed))
    set({ collapsed })
  },
}))
