'use client'

import { loginUrl } from '@/lib/auth/session'
import { Button } from '@/components/ui/button'

/**
 * Logged in, but no CRM role (Vue: pages/NotPermitted.vue). Frappe refused boot data,
 * so there are no translations to use: the text stays in English.
 */
export function NotPermitted({ csrfToken }: { csrfToken: string }) {
  async function switchAccount() {
    try {
      await fetch('/api/method/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Frappe-CSRF-Token': csrfToken },
      })
    } finally {
      window.location.assign(loginUrl('/crm'))
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-surface-gray-1 px-4">
      <div className="max-w-md text-center">
        <h1 className="text-4xl font-semibold text-ink-gray-5">Access Denied</h1>
        <div className="my-[15px] w-full border-t border-outline-gray-2" />
        <p className="text-p-base text-ink-gray-4">
          {'You do not have enough permissions to access Frappe CRM. Please contact your administrator if you believe this is an error.'}
        </p>
        <Button variant="solid" size="md" className="mt-5 w-full" onClick={switchAccount}>
          Login with Different Account
        </Button>
      </div>
    </div>
  )
}
