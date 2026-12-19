'use client'

/**
 * TanStack Query hooks over the Frappe client. These replace frappe-ui's
 * `createResource` (useFrappeCall) and plain `call()` for writes (useFrappeMutation).
 *
 * Query keys: ['frappe', 'method', <method path>, <args>]. Keeping one shape makes
 * invalidation after writes and realtime events predictable (ADR-015).
 */

import {
  useMutation,
  useQuery,
  type QueryKey,
  type UseMutationOptions,
  type UseQueryOptions,
} from '@tanstack/react-query'
import type { ZodType } from 'zod'
import { call } from './browser-client'
import type { FrappeError } from './errors'
import type { FrappeArgs, HttpMethod } from './types'

export function methodQueryKey(method: string, args?: FrappeArgs): QueryKey {
  return args === undefined ? ['frappe', 'method', method] : ['frappe', 'method', method, args]
}

export interface UseFrappeCallOptions<T>
  extends Omit<UseQueryOptions<T, FrappeError, T, QueryKey>, 'queryKey' | 'queryFn'> {
  httpMethod?: HttpMethod
  schema?: ZodType<T>
}

/**
 * Read data from a whitelisted method. GET by default, since these are reads, and
 * GET is what Frappe expects for side-effect-free calls.
 */
export function useFrappeCall<T>(method: string, args?: FrappeArgs, options: UseFrappeCallOptions<T> = {}) {
  const { httpMethod = 'GET', schema, ...queryOptions } = options
  return useQuery<T, FrappeError, T, QueryKey>({
    queryKey: methodQueryKey(method, args),
    queryFn: ({ signal }) => call<T>(method, args, { httpMethod, schema, signal }),
    ...queryOptions,
  })
}

/** Write through a whitelisted method (POST, with the CSRF token). */
export function useFrappeMutation<T, TArgs extends FrappeArgs = FrappeArgs>(
  method: string,
  options: Omit<UseMutationOptions<T, FrappeError, TArgs>, 'mutationFn'> & { schema?: ZodType<T> } = {},
) {
  const { schema, ...mutationOptions } = options
  return useMutation<T, FrappeError, TArgs>({
    mutationFn: (args) => call<T>(method, args, { httpMethod: 'POST', schema }),
    ...mutationOptions,
  })
}
