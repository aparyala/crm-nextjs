import { describe, expect, it, vi } from 'vitest'
import { z } from 'zod'
import { assertMethodPath, createFrappeClient, encodeQuery } from '@/lib/frappe/client'
import { FrappeError, FrappeNetworkError } from '@/lib/frappe/errors'

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('encodeQuery', () => {
  it('JSON-encodes objects and arrays and drops empty values', () => {
    const query = encodeQuery({ doctype: 'CRM Lead', filters: { status: 'New' }, fields: ['name'], x: null, y: undefined })
    const params = new URLSearchParams(query.slice(1))
    expect(params.get('doctype')).toBe('CRM Lead')
    expect(params.get('filters')).toBe('{"status":"New"}')
    expect(params.get('fields')).toBe('["name"]')
    expect(params.has('x')).toBe(false)
    expect(params.has('y')).toBe(false)
  })

  it('returns an empty string when there is nothing to send', () => {
    expect(encodeQuery()).toBe('')
    expect(encodeQuery({ a: undefined })).toBe('')
  })
})

describe('assertMethodPath', () => {
  it('accepts dotted method paths', () => {
    expect(() => assertMethodPath('crm.api.session.get_users')).not.toThrow()
    expect(() => assertMethodPath('logout')).not.toThrow()
  })

  it.each(['../secret', 'crm.api/../x', 'https://evil.example/x', 'a..b', '', 'crm.api.x?y=1'])(
    'refuses %s',
    (path) => {
      expect(() => assertMethodPath(path)).toThrow()
    },
  )
})

describe('createFrappeClient().call', () => {
  it('POSTs JSON to /api/method and returns `message`', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ message: { ok: 1 } }))
    const client = createFrappeClient({
      baseUrl: 'http://frappe:8000',
      headers: (method) => (method === 'GET' ? {} : { 'X-Frappe-CSRF-Token': 't' }),
      fetch: fetchMock,
    })

    await expect(client.call('crm.api.doc.save', { name: 'L-1' })).resolves.toEqual({ ok: 1 })

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('http://frappe:8000/api/method/crm.api.doc.save')
    expect(init.method).toBe('POST')
    expect(init.body).toBe('{"name":"L-1"}')
    expect(init.cache).toBe('no-store')
    expect((init.headers as Record<string, string>)['X-Frappe-CSRF-Token']).toBe('t')
  })

  it('sends GET arguments in the query string, with no body or CSRF header', async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ message: [] }))
    const client = createFrappeClient({
      baseUrl: '',
      headers: (method) => (method === 'GET' ? {} : { 'X-Frappe-CSRF-Token': 't' }),
      fetch: fetchMock,
    })

    await client.call('crm.api.session.get_users', { include_all: 1 }, { httpMethod: 'GET' })

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('/api/method/crm.api.session.get_users?include_all=1')
    expect(init.body).toBeUndefined()
    expect((init.headers as Record<string, string>)['X-Frappe-CSRF-Token']).toBeUndefined()
  })

  it('validates the result when a schema is given', async () => {
    const client = createFrappeClient({ baseUrl: '', fetch: async () => jsonResponse({ message: { count: 'x' } }) })
    await expect(
      client.call('m', undefined, { schema: z.object({ count: z.number() }) }),
    ).rejects.toThrow()
  })

  it('throws a FrappeError and tells onError about it', async () => {
    const onError = vi.fn()
    const client = createFrappeClient({
      baseUrl: '',
      onError,
      fetch: async () => jsonResponse({ exc_type: 'PermissionError', exception: 'frappe.exceptions.PermissionError: No' }, 403),
    })

    const error = await client.call('m').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(FrappeError)
    expect((error as FrappeError).status).toBe(403)
    expect(onError).toHaveBeenCalledWith(error)
  })

  it('wraps network failures', async () => {
    const client = createFrappeClient({
      baseUrl: '',
      fetch: async () => {
        throw new TypeError('fetch failed')
      },
    })
    await expect(client.call('m')).rejects.toBeInstanceOf(FrappeNetworkError)
  })

  it('refuses a bad method path before making any request', async () => {
    const fetchMock = vi.fn()
    const client = createFrappeClient({ baseUrl: '', fetch: fetchMock })
    await expect(client.call('../../etc')).rejects.toThrow('Invalid Frappe method path')
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
