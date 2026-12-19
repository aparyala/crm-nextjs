import 'server-only'

/**
 * Frappe client for Server Components, route handlers and middleware.
 *
 * Talks to Frappe on the internal network and forwards only the user's `sid`
 * cookie, nothing else from the incoming request, so Frappe sees the same session
 * the browser has and applies the same permissions (ADR-003). Responses are never
 * cached (`cache: 'no-store'` in client.ts), so one user's data can't be served to
 * another.
 */

import { cookies } from 'next/headers'
import { serverEnv } from '@/config/server-env'
import { SESSION_COOKIE } from '@/lib/auth/session'
import { createFrappeClient } from './client'

/** A client acting as whoever owns `sid`. */
export function createServerFrappeClient(sid: string | undefined) {
  const { FRAPPE_INTERNAL_URL, FRAPPE_SITE_NAME } = serverEnv()

  return createFrappeClient({
    baseUrl: FRAPPE_INTERNAL_URL,
    headers: () => ({
      'X-Frappe-Site-Name': FRAPPE_SITE_NAME,
      ...(sid ? { Cookie: `${SESSION_COOKIE}=${encodeURIComponent(sid)}` } : {}),
    }),
  })
}

/** A client for the current request's user (Server Components, route handlers). */
export async function getServerFrappeClient() {
  const store = await cookies()
  return createServerFrappeClient(store.get(SESSION_COOKIE)?.value)
}
