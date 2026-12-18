import { NotMigratedYet } from '@/components/shared/not-migrated-yet'
import { loadBoot } from '@/lib/boot/load-boot'
import { createTranslator } from '@/lib/i18n/translate'

export default async function HomePage() {
  // Same request as the layout, so React's cache() makes this free.
  const result = await loadBoot()
  const t = createTranslator(result.kind === 'ok' ? result.boot.translated_messages : null)
  return <NotMigratedYet path="/" title="Home" t={t} />
}
