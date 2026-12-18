'use client'

import type { QueryClient } from '@tanstack/react-query'
import { call } from '@/lib/frappe/browser-client'
import { loginUrl } from './session'

/**
 * Log out through Frappe, then go to Frappe's login page, like the Vue app's
 * sessionStore().logout. Cached data and service-worker caches are cleared first,
 * so nothing from this user is left in the tab for the next person.
 */
export async function logout(queryClient: QueryClient, returnTo = '/crm') {
  try {
    await call('logout', undefined, { httpMethod: 'POST' })
  } finally {
    queryClient.clear()
    if ('caches' in window) {
      const keys = await caches.keys().catch(() => [])
      await Promise.all(keys.map((key) => caches.delete(key)))
    }
    window.location.assign(loginUrl(returnTo))
  }
}
