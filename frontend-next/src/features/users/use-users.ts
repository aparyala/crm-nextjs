'use client'

import { useCallback, useMemo } from 'react'
import { useFrappeCall, methodQueryKey } from '@/lib/frappe/hooks'
import { useSessionUser } from '@/lib/boot/boot-provider'
import { registerCacheKey } from '@/lib/socket/refetch-registry'
import { normalizeUsers, stubUser, type CrmUser } from './users'

const GET_USERS = 'crm.api.session.get_users'

// The Vue app caches this resource as 'crm-users'; a refetch_resource for that key
// reloads this query.
registerCacheKey('crm-users', methodQueryKey(GET_USERS))

type GetUsersResponse = [Array<Partial<CrmUser>>, Array<Partial<CrmUser>>]

/**
 * CRM users (`crm.api.session.get_users`). The fast list only: the Vue app's
 * background `include_all` fetch for non-CRM users comes with the features that
 * need it (activity authors, email typeahead).
 */
export function useUsers() {
  const sessionUser = useSessionUser()
  const query = useFrappeCall<GetUsersResponse>(GET_USERS, undefined, { staleTime: 5 * 60_000 })

  const { allUsers, crmUsers, byName } = useMemo(() => {
    const [all, crm] = query.data ?? [[], []]
    const allUsers = normalizeUsers(all)
    const crmUsers = normalizeUsers(crm)
    const byName = new Map<string, CrmUser>()
    for (const user of allUsers) {
      byName.set(user.name, user)
      if (user.name === 'Administrator') byName.set(user.email, user)
    }
    return { allUsers, crmUsers, byName }
  }, [query.data])

  const getUser = useCallback(
    (email?: string | null): CrmUser => {
      const key = !email || email === 'sessionUser' ? sessionUser : email
      return byName.get(key) ?? stubUser(key)
    },
    [byName, sessionUser],
  )

  return { ...query, allUsers, crmUsers, getUser, sessionUser }
}
