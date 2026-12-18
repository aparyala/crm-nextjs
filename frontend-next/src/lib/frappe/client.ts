/**
 * Transport-agnostic Frappe client. The browser and server clients wrap this with
 * their own base URL and headers (see browser-client.ts and server-client.ts).
 */

import { FrappeError, FrappeNetworkError, parseFrappeError } from './errors'
import type { CallOptions, FrappeArgs, HttpMethod } from './types'

export interface FrappeTransport {
  /** '' for same-origin browser calls; the internal Frappe URL on the server. */
  baseUrl: string
  /** Headers added to every request (cookie, CSRF token, site name). Undefined ones are left out. */
  headers?: (httpMethod: HttpMethod) => Record<string, string | undefined>
  credentials?: RequestCredentials
  /** Called with every FrappeError before it's thrown (e.g. to detect session expiry). */
  onError?: (error: FrappeError) => void
  /** Overridable for tests. */
  fetch?: typeof fetch
}

/**
 * Query-string encoding the way Frappe reads it: scalars as-is, objects and arrays
 * JSON-encoded, undefined/null left out.
 */
export function encodeQuery(args: FrappeArgs = {}): string {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(args)) {
    if (value === undefined || value === null) continue
    params.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value))
  }
  const query = params.toString()
  return query ? `?${query}` : ''
}

/** Validates a dotted method path, so a caller can't steer the request elsewhere. */
export function assertMethodPath(method: string): void {
  if (!/^[A-Za-z_][\w]*(\.[A-Za-z_][\w]*)*$/.test(method)) {
    throw new Error(`Invalid Frappe method path: ${method}`)
  }
}

async function readBody(response: Response): Promise<unknown> {
  const text = await response.text()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}

export async function request(
  transport: FrappeTransport,
  path: string,
  init: { httpMethod: HttpMethod; args?: FrappeArgs; signal?: AbortSignal },
): Promise<unknown> {
  const { httpMethod, args, signal } = init
  const isGet = httpMethod === 'GET'
  const url = `${transport.baseUrl}${path}${isGet ? encodeQuery(args) : ''}`

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...(isGet ? {} : { 'Content-Type': 'application/json; charset=utf-8' }),
  }
  for (const [key, value] of Object.entries(transport.headers?.(httpMethod) ?? {})) {
    if (value !== undefined) headers[key] = value
  }

  let response: Response
  try {
    response = await (transport.fetch ?? fetch)(url, {
      method: httpMethod,
      headers,
      body: isGet ? undefined : JSON.stringify(args ?? {}),
      credentials: transport.credentials,
      signal,
      cache: 'no-store',
    })
  } catch (cause) {
    if (signal?.aborted) throw cause
    throw new FrappeNetworkError(`Could not reach the server for ${path}`, { cause })
  }

  const body = await readBody(response)
  if (!response.ok) {
    const error = parseFrappeError(response.status, body)
    transport.onError?.(error)
    throw error
  }
  return body
}

export function createFrappeClient(transport: FrappeTransport) {
  /** Call a whitelisted method: `/api/method/<path>`. Returns `message`. */
  async function call<T = unknown>(
    method: string,
    args?: FrappeArgs,
    options: CallOptions<T> = {},
  ): Promise<T> {
    assertMethodPath(method)
    const body = await request(transport, `/api/method/${method}`, {
      httpMethod: options.httpMethod ?? 'POST',
      args,
      signal: options.signal,
    })
    const message = body && typeof body === 'object' ? (body as { message?: unknown }).message : body
    return options.schema ? options.schema.parse(message) : (message as T)
  }

  return { call, transport }
}

export type FrappeClient = ReturnType<typeof createFrappeClient>
