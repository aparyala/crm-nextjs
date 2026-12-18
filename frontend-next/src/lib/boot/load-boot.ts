import 'server-only'

import { cache } from 'react'
import { cookies } from 'next/headers'
import { SESSION_COOKIE, USER_ID_COOKIE, userFromCookieValue } from '@/lib/auth/session'
import { FrappeError } from '@/lib/frappe/errors'
import { createServerFrappeClient } from '@/lib/frappe/server-client'
import { bootResponseSchema, type Boot } from './schema'

export type BootResult =
  | { kind: 'ok'; boot: Boot; user: string }
  /** Not logged in, or the session ran out. */
  | { kind: 'guest' }
  /** Logged in, but not allowed into the CRM. The token is only for logging out. */
  | { kind: 'not-permitted'; csrfToken: string }
  /** Must set a password first (Frappe Cloud site owners). */
  | { kind: 'redirect'; to: string }

/**
 * Loads boot data for this request, as the user. Wrapped in React's `cache()`, so a
 * layout and a page asking in the same request share one call. Not cached across
 * requests: boot holds the user's CSRF token and language.
 */
export const loadBoot = cache(async (): Promise<BootResult> => {
  const store = await cookies()
  const sid = store.get(SESSION_COOKIE)?.value
  const user = userFromCookieValue(store.get(USER_ID_COOKIE)?.value)

  if (!sid || !user) return { kind: 'guest' }

  const client = createServerFrappeClient(sid)
  try {
    const result = await client.call('crm.api.session.get_boot', undefined, {
      httpMethod: 'GET',
      schema: bootResponseSchema,
    })
    if ('redirect' in result) return { kind: 'redirect', to: result.redirect }
    if ('not_permitted' in result) return { kind: 'not-permitted', csrfToken: result.csrf_token }
    return { kind: 'ok', boot: result.boot, user }
  } catch (error) {
    // get_boot answers every logged-in user, so a refusal means Frappe sees a guest:
    // the session ran out and the user_id cookie is stale.
    if (error instanceof FrappeError && (error.status === 401 || error.status === 403)) {
      return { kind: 'guest' }
    }
    throw error
  }
})
