/**
 * Frappe error responses, turned into one error type.
 *
 * Frappe reports errors as an HTTP 4xx/5xx with a JSON body like:
 *
 *   {
 *     "exc_type": "MandatoryError",
 *     "exception": "frappe.exceptions.MandatoryError: ...",
 *     "_server_messages": "[\"{\\\"message\\\": \\\"...\\\"}\"]",
 *     "exc": "[\"Traceback ...\"]"
 *   }
 *
 * `_server_messages` is a JSON string holding a list of JSON strings, so it needs
 * two parses. FrappeError exposes `messages` and `excType` the same way frappe-ui's
 * error does (`err.messages`, `err.exc_type`), so logic ported from the Vue app
 * (e.g. parsing field names out of MandatoryError messages) keeps working.
 */

export interface FrappeServerMessage {
  message: string
  title?: string
  indicator?: string
  raise_exception?: number | boolean
}

export class FrappeError extends Error {
  readonly status: number
  readonly excType: string | null
  readonly messages: string[]
  readonly serverMessages: FrappeServerMessage[]
  readonly exception: string | null
  readonly body: unknown

  constructor(init: {
    status: number
    excType?: string | null
    messages?: string[]
    serverMessages?: FrappeServerMessage[]
    exception?: string | null
    body?: unknown
  }) {
    const messages = init.messages ?? []
    super(messages[0] || init.exception || `Request failed with status ${init.status}`)
    this.name = 'FrappeError'
    this.status = init.status
    this.excType = init.excType ?? null
    this.messages = messages
    this.serverMessages = init.serverMessages ?? []
    this.exception = init.exception ?? null
    this.body = init.body
  }

  /** frappe-ui spelling, kept so ported code reading `err.exc_type` still works. */
  get exc_type(): string | null {
    return this.excType
  }

  get isPermissionError(): boolean {
    return this.excType === 'PermissionError' || this.status === 403
  }

  get isNotFound(): boolean {
    return this.excType === 'DoesNotExistError' || this.status === 404
  }

  get isCsrfError(): boolean {
    return this.excType === 'CSRFTokenError'
  }
}

/** Errors from the network itself (offline, DNS, aborted), not from Frappe. */
export class FrappeNetworkError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'FrappeNetworkError'
  }
}

function safeJsonParse(value: unknown): unknown {
  if (typeof value !== 'string') return value
  try {
    return JSON.parse(value)
  } catch {
    return value
  }
}

/** Strip HTML tags Frappe sometimes puts in messages (e.g. `<b>Field</b>`). */
function stripHtml(text: string): string {
  return text.replace(/<[^>]*>/g, '').trim()
}

export function parseServerMessages(raw: unknown): FrappeServerMessage[] {
  const list = safeJsonParse(raw)
  if (!Array.isArray(list)) return []

  return list
    .map((item): FrappeServerMessage | null => {
      const parsed = safeJsonParse(item)
      if (typeof parsed === 'string') return { message: parsed }
      if (parsed && typeof parsed === 'object' && 'message' in parsed) {
        const message = (parsed as { message: unknown }).message
        return { ...(parsed as object), message: String(message ?? '') } as FrappeServerMessage
      }
      return null
    })
    .filter((m): m is FrappeServerMessage => m !== null && m.message !== '')
}

/**
 * The message from `exception`, without the Python class prefix:
 * "frappe.exceptions.ValidationError: Email is invalid" → "Email is invalid".
 */
function messageFromException(exception: string): string {
  const match = exception.match(/^[\w.]+(?:Error|Exception|Expired):\s*([\s\S]*)$/)
  return (match ? match[1] : exception).trim()
}

export function parseFrappeError(status: number, body: unknown): FrappeError {
  if (!body || typeof body !== 'object') {
    return new FrappeError({
      status,
      messages: typeof body === 'string' && body ? [stripHtml(body).slice(0, 500)] : [],
      body,
    })
  }

  const data = body as Record<string, unknown>
  const serverMessages = parseServerMessages(data._server_messages)
  const exception = typeof data.exception === 'string' ? data.exception : null

  let messages = serverMessages.map((m) => stripHtml(m.message)).filter(Boolean)
  if (!messages.length && exception) messages = [messageFromException(exception)]
  if (!messages.length && typeof data.message === 'string') messages = [data.message]

  return new FrappeError({
    status,
    excType: typeof data.exc_type === 'string' ? data.exc_type : null,
    messages,
    serverMessages,
    exception,
    body,
  })
}
