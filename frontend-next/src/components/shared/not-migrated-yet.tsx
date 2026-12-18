import { ExternalLink } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { vueAppHref } from '@/config/navigation'
import type { Translate } from '@/lib/i18n/translate'

/**
 * Shown on a route of this app whose page hasn't been migrated yet, with a link to
 * the same page in the Vue app. Only exists during the migration (basePath
 * /crm-next); every route has its real page by cutover.
 */
export function NotMigratedYet({ path, title, t }: { path: string; title: string; t: Translate }) {
  return (
    <div className="grid h-full place-items-center px-4 py-20 text-center">
      <div className="flex max-w-md flex-col items-center gap-3">
        <h1 className="text-2xl font-semibold text-ink-gray-8">{t(title)}</h1>
        <p className="text-p-base text-ink-gray-5">
          {t('This page has not been moved to the new frontend yet. You can use it in the current CRM.')}
        </p>
        <Button asChild variant="solid" size="md">
          <a href={vueAppHref(path)}>
            {t('Open in current CRM')}
            <ExternalLink />
          </a>
        </Button>
      </div>
    </div>
  )
}
