import { describe, expect, it } from 'vitest'
import { loginUrl, userFromCookieString, userFromCookieValue } from '@/lib/auth/session'

describe('user cookie helpers', () => {
  it('reads the user and treats Guest as nobody', () => {
    expect(userFromCookieValue('jane%40example.com')).toBe('jane@example.com')
    expect(userFromCookieValue('Guest')).toBeNull()
    expect(userFromCookieValue('')).toBeNull()
    expect(userFromCookieValue(undefined)).toBeNull()
  })

  it('finds user_id in a cookie string', () => {
    expect(userFromCookieString('full_name=Jane; user_id=jane%40example.com; system_user=yes')).toBe(
      'jane@example.com',
    )
    expect(userFromCookieString('user_id=Guest')).toBeNull()
    expect(userFromCookieString('other=1')).toBeNull()
  })
})

describe('loginUrl', () => {
  it('returns to a same-site path', () => {
    expect(loginUrl('/crm-next/leads?view=x')).toBe(
      `/login?redirect-to=${encodeURIComponent('/crm-next/leads?view=x')}`,
    )
  })

  it.each(['//evil.example', '/\\evil.example', 'https://evil.example', 'javascript:alert(1)', ''])(
    'never returns to %s',
    (target) => {
      expect(loginUrl(target)).toBe(`/login?redirect-to=${encodeURIComponent('/crm')}`)
    },
  )
})
