import type { ReactNode } from 'react'
import { DesktopLayout } from '@/components/layout/desktop-layout'
import { FullPageRedirect } from '@/components/shared/full-page-redirect'
import { NotPermitted } from '@/components/shared/not-permitted'
import { vueAppHref } from '@/config/navigation'
import { loginUrl } from '@/lib/auth/session'
import { loadBoot } from '@/lib/boot/load-boot'
import { CrmProviders } from '../providers'

/**
 * Every logged-in CRM page goes through here. Boot data is loaded on the server,
 * as the user, on each request: Frappe decides who may come in, not this app.
 */
export default async function CrmLayout({ children }: { children: ReactNode }) {
  const result = await loadBoot()

  // Login, set-password and the Vue pages live outside this app (and its basePath),
  // so these are full page loads rather than next/navigation redirects.
  if (result.kind === 'guest') return <FullPageRedirect to={loginUrl('/crm')} />
  if (result.kind === 'redirect') return <FullPageRedirect to={result.to} />
  if (result.kind === 'not-permitted') return <NotPermitted csrfToken={result.csrfToken} />

  const { boot, user } = result
  // First-run setup isn't migrated yet: send the user to it in the Vue app, as its
  // router does (frontend/src/router.js → getSetupRedirect).
  if (boot.crm_setup_pending) return <FullPageRedirect to={vueAppHref('/setup')} />

  return (
    <CrmProviders boot={boot} user={user}>
      <DesktopLayout>{children}</DesktopLayout>
    </CrmProviders>
  )
}
