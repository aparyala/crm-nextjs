import type { QueryClient, QueryKey } from '@tanstack/react-query'

/**
 * Maps frappe-ui cache keys to TanStack Query keys.
 *
 * The backend can send `refetch_resource` with a frappe-ui `cache_key`, expecting the
 * frontend resource cached under that key to reload. TanStack Query doesn't know
 * frappe-ui's keys, so each query that stands in for a frappe-ui resource registers
 * its old cache key here (see docs/API_INVENTORY.md §6).
 *
 * frappe-ui cache keys are strings or arrays; both are compared as JSON.
 */

const registry = new Map<string, QueryKey>()

function normalise(cacheKey: unknown): string {
  return typeof cacheKey === 'string' ? cacheKey : JSON.stringify(cacheKey)
}

export function registerCacheKey(frappeUiCacheKey: unknown, queryKey: QueryKey) {
  registry.set(normalise(frappeUiCacheKey), queryKey)
}

/** Handle a `refetch_resource` event. Returns true when a query was invalidated. */
export function handleRefetchResource(queryClient: QueryClient, data: unknown): boolean {
  if (!data || typeof data !== 'object' || !('cache_key' in data)) return false
  const queryKey = registry.get(normalise((data as { cache_key: unknown }).cache_key))
  if (!queryKey) return false
  void queryClient.invalidateQueries({ queryKey })
  return true
}

/** For tests. */
export function clearCacheKeyRegistry() {
  registry.clear()
}
