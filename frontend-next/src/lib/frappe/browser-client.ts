'use client'

/**
 * Frappe client for Client Components. Calls go straight to Frappe on the same
 * origin (`/api/...`), with the browser sending Frappe's HttpOnly `sid` cookie itself.
 * Nothing goes through a Next.js proxy (ADR-003).
 */

import { loginUrl, userFromCookieString } from '@/lib/auth/session'
import { createFrappeClient } from './client'
import { createResourceHelpers } from './resources'
import type { FrappeError } from './errors'

let csrfToken: string | null = null

/** Set once from boot data (BootProvider). Sent on every non-GET request. */
export function setCsrfToken(token: string | null | undefined) {
  csrfToken = token || null
}

let redirectingToLogin = false

/**
 * A 401/403 while the `user_id` cookie says Guest means the session ran out (Frappe
 * swaps the cookie to Guest when it does). Send the user to log in and come back
 * here. A 403 for a still-logged-in user is a real permission error and is left to
 * the caller.
 */
function handleSessionExpiry(error: FrappeError) {
  if (typeof window === 'undefined' || redirectingToLogin) return
  if (error.status !== 401 && error.status !== 403) return
  if (userFromCookieString(document.cookie)) return

  redirectingToLogin = true
  const here = window.location.pathname + window.location.search + window.location.hash
  window.location.assign(loginUrl(here))
}

export const frappe = createFrappeClient({
  baseUrl: '',
  credentials: 'include',
  headers: (httpMethod) =>
    httpMethod !== 'GET' && csrfToken ? { 'X-Frappe-CSRF-Token': csrfToken } : {},
  onError: handleSessionExpiry,
})

export const call = frappe.call
export const resources = createResourceHelpers(frappe)

export function getCsrfToken() {
  return csrfToken
}
