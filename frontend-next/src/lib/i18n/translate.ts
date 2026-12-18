/**
 * `__()` — the same translation function the Vue app has (frontend/src/translation.js).
 *
 *   __('Hello')                      → translated text
 *   __('{0} leads', [12])            → placeholders filled in
 *   __('Open', [], 'Lead status')    → context-specific translation
 *
 * Messages come from boot data (`translated_messages`, built by Frappe from
 * crm/locale/*.po).
 *
 * Browser: BootProvider calls setTranslatedMessages once, and `__()` is also a
 * global, because CRM Form Scripts call it as one.
 *
 * Server: module state is shared by every request on the Node process, so it must
 * never hold one user's language. Server Components use createTranslator(boot
 * messages) instead. On the server, the global `__()` returns the text untranslated.
 */

export type TranslatedMessages = Record<string, string>
export type Translate = (message: string, replace?: unknown[], context?: string | null) => string

function format(message: string, replace: unknown[] = []) {
  return message.replace(/{(\d+)}/g, (match, index: string) => {
    const value = replace[Number(index)]
    return typeof value !== 'undefined' ? String(value) : match
  })
}

export function createTranslator(messages: TranslatedMessages | null | undefined): Translate {
  const table = messages ?? {}

  return function translate(message, replace, context = null) {
    let translated = ''

    if (context) {
      const key = `${message}:${context}`
      if (table[key]) translated = table[key]
    }
    if (!translated) translated = table[message] || message

    if (!/{\d+}/.test(message)) return translated
    return format(translated, replace)
  }
}

let browserTranslate: Translate = createTranslator({})

/** Browser only. Ignored on the server (see the note at the top). */
export function setTranslatedMessages(messages: TranslatedMessages | null | undefined) {
  if (typeof window === 'undefined') return
  browserTranslate = createTranslator(messages)
}

export const translate: Translate = (message, replace, context) =>
  browserTranslate(message, replace, context)

export const __ = translate
