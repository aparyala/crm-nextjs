/**
 * Session helpers shared by the server (middleware, layouts) and the browser.
 *
 * Frappe's session cookie is `sid` (HttpOnly; JavaScript never sees it). Frappe also
 * sets a readable `user_id` cookie, which the Vue app uses to tell whether someone is
 * logged in. These helpers read only `user_id`. That cookie decides which page to show
 * (login redirect vs Not Permitted), never what data someone can see: Frappe still
 * checks the real session on every request.
 */

export const SESSION_COOKIE = 'sid'
export const USER_ID_COOKIE = 'user_id'

/** The logged-in user from a `user_id` cookie value, or null for guests. */
export function userFromCookieValue(value: string | undefined | null): string | null {
  if (!value) return null
  const user = decodeURIComponent(value)
  return user && user !== 'Guest' ? user : null
}

/** Read `user_id` from a raw `document.cookie` string. */
export function userFromCookieString(cookieString: string): string | null {
  for (const part of cookieString.split(';')) {
    const [rawName, ...rest] = part.trim().split('=')
    if (rawName === USER_ID_COOKIE) return userFromCookieValue(rest.join('='))
  }
  return null
}

/**
 * Frappe's login page, coming back to `redirectTo` afterwards. Only same-site paths
 * are allowed back in, so the login page can't be turned into an open redirect.
 */
export function loginUrl(redirectTo: string): string {
  // "//evil.com" and "/\\evil.com" both leave the site in a browser.
  const safe = /^\/(?![/\\])/.test(redirectTo) ? redirectTo : '/crm'
  return `/login?redirect-to=${encodeURIComponent(safe)}`
}
