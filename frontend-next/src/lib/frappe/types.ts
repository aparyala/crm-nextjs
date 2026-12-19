import type { ZodType } from 'zod'

/** Arguments sent to a whitelisted method. Objects and arrays are JSON-encoded. */
export type FrappeArgs = Record<string, unknown>

export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'DELETE'

export interface CallOptions<T> {
  /** HTTP method. Default POST, like frappe-ui's `call()`. */
  httpMethod?: HttpMethod
  /** Validates and types the `message` in the response. */
  schema?: ZodType<T>
  signal?: AbortSignal
}

/** Body of `/api/method/<path>` on success. */
export interface FrappeMethodResponse<T> {
  message: T
}

/** Body of `/api/resource/<Doctype>` on success. */
export interface FrappeResourceResponse<T> {
  data: T
}

/** Frappe list filters: `{ status: 'Open' }` or `[['status', '=', 'Open']]`. */
export type FrappeFilters =
  | Record<string, unknown>
  | Array<[string, string, unknown] | [string, string, string, unknown]>

export interface FrappeDoc {
  name: string
  doctype?: string
  owner?: string
  creation?: string
  modified?: string
  modified_by?: string
  docstatus?: 0 | 1 | 2
  [field: string]: unknown
}
