'use client'

import { useEffect } from 'react'

/**
 * Leaves the Next.js app for a Frappe page (login, set password), with a full page
 * load. Used from Server Components, where `redirect()` would prefix the path with
 * this app's basePath.
 */
export function FullPageRedirect({ to }: { to: string }) {
  useEffect(() => {
    window.location.replace(to)
  }, [to])
  return null
}
