import { describe, expect, it } from 'vitest'
import { FrappeError, parseFrappeError, parseServerMessages } from '@/lib/frappe/errors'

describe('parseServerMessages', () => {
  it('parses the double-encoded list Frappe sends', () => {
    const raw = JSON.stringify([
      JSON.stringify({ message: 'First', indicator: 'red' }),
      JSON.stringify({ message: 'Second' }),
    ])
    expect(parseServerMessages(raw)).toEqual([
      { message: 'First', indicator: 'red' },
      { message: 'Second' },
    ])
  })

  it('accepts plain strings and skips empty or broken entries', () => {
    const raw = JSON.stringify(['Plain text', JSON.stringify({ message: '' }), JSON.stringify(42)])
    expect(parseServerMessages(raw)).toEqual([{ message: 'Plain text' }])
  })

  it('returns an empty list for anything that is not a list', () => {
    expect(parseServerMessages(undefined)).toEqual([])
    expect(parseServerMessages('not json')).toEqual([])
    expect(parseServerMessages('{"a":1}')).toEqual([])
  })
})

describe('parseFrappeError', () => {
  it('uses server messages first, without HTML', () => {
    const error = parseFrappeError(417, {
      exc_type: 'MandatoryError',
      exception: 'frappe.exceptions.MandatoryError: ignored',
      _server_messages: JSON.stringify([JSON.stringify({ message: '<b>Email</b> is required' })]),
    })
    expect(error).toBeInstanceOf(FrappeError)
    expect(error.status).toBe(417)
    expect(error.excType).toBe('MandatoryError')
    expect(error.exc_type).toBe('MandatoryError')
    expect(error.messages).toEqual(['Email is required'])
    expect(error.message).toBe('Email is required')
  })

  it('falls back to the exception text without the class name', () => {
    const error = parseFrappeError(417, {
      exc_type: 'ValidationError',
      exception: 'frappe.exceptions.ValidationError: Email is invalid',
    })
    expect(error.messages).toEqual(['Email is invalid'])
  })

  it('falls back to `message`, then to the status', () => {
    expect(parseFrappeError(500, { message: 'Boom' }).messages).toEqual(['Boom'])
    expect(parseFrappeError(502, null).message).toBe('Request failed with status 502')
  })

  it('keeps a short, tag-free excerpt of an HTML error page', () => {
    const error = parseFrappeError(502, '<html><body><h1>Bad Gateway</h1></body></html>')
    expect(error.messages).toEqual(['Bad Gateway'])
  })

  it('flags permission, not-found and CSRF errors', () => {
    expect(parseFrappeError(403, {}).isPermissionError).toBe(true)
    expect(parseFrappeError(417, { exc_type: 'PermissionError' }).isPermissionError).toBe(true)
    expect(parseFrappeError(404, {}).isNotFound).toBe(true)
    expect(parseFrappeError(400, { exc_type: 'CSRFTokenError' }).isCsrfError).toBe(true)
  })
})
