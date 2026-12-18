import { QueryClient } from '@tanstack/react-query'
import { FrappeError } from '@/lib/frappe/errors'

/**
 * Defaults for server data. Frappe errors that won't change on a retry (permission,
 * not found, validation) are not retried; network blips are, twice.
 */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          if (error instanceof FrappeError && error.status < 500) return false
          return failureCount < 2
        },
      },
      mutations: { retry: false },
    },
  })
}
