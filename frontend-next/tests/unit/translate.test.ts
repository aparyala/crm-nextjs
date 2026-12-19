import { describe, expect, it } from 'vitest'
import { createTranslator, setTranslatedMessages, translate } from '@/lib/i18n/translate'

describe('createTranslator', () => {
  const t = createTranslator({ Leads: 'Prospects', 'Open:Lead status': 'Ouvert', '{0} leads': '{0} prospects' })

  it('translates, and returns the text as-is when there is no translation', () => {
    expect(t('Leads')).toBe('Prospects')
    expect(t('Deals')).toBe('Deals')
  })

  it('prefers a context-specific translation', () => {
    expect(t('Open', [], 'Lead status')).toBe('Ouvert')
    expect(t('Open')).toBe('Open')
  })

  it('fills placeholders and leaves unknown ones alone', () => {
    expect(t('{0} leads', [12])).toBe('12 prospects')
    expect(t('{0} of {1}', ['a'])).toBe('a of {1}')
  })

  it('works with no messages at all', () => {
    expect(createTranslator(null)('Hello')).toBe('Hello')
  })
})

describe('browser translator', () => {
  it('ignores messages on the server, so one user\'s language never leaks to another', () => {
    // Vitest runs in Node here: there is no window.
    setTranslatedMessages({ Leads: 'Prospects' })
    expect(translate('Leads')).toBe('Leads')
  })
})
