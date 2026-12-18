import type { translate } from '@/lib/i18n/translate'

declare global {
  /**
   * The translation function, available everywhere like in the Vue app.
   * Defined on globalThis in src/lib/i18n/global.ts.
   */
  var __: typeof translate
}

export {}
