/**
 * Users, ported from frontend/src/stores/users.js. Pure helpers live here; the
 * React hook is in use-users.ts.
 */

export interface CrmUser {
  name: string
  email: string
  full_name: string
  first_name?: string | null
  last_name?: string | null
  user_image?: string | null
  user_type?: string | null
  language?: string | null
  enabled?: number
  role?: string | null
  roles?: string[]
  is_telephony_agent?: boolean
  session_user?: boolean
  crm_availability?: string | null
  crm_availability_changed_on?: string | null
}

/** Same rules as the Vue app's normalizeUser: always a name, email and full_name. */
export function normalizeUser(user: Partial<CrmUser>): CrmUser {
  const name = user.name || user.email || ''
  const email = user.email || name
  const fallbackName = name || email
  return {
    ...user,
    name,
    email,
    full_name: user.full_name?.trim() || fallbackName,
  } as CrmUser
}

export function normalizeUsers(users: Array<Partial<CrmUser> | null | undefined> | null | undefined) {
  return (users ?? []).filter((u): u is Partial<CrmUser> => Boolean(u)).map(normalizeUser)
}

/** A stand-in for a user we have no record of, like the Vue app's getUser() stub. */
export function stubUser(email: string): CrmUser {
  const short = email.split('@')[0]
  return { name: email, email, full_name: short, first_name: short, last_name: '', user_image: null, role: null }
}

export function initials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean)
  if (!parts.length) return '?'
  const first = parts[0][0] ?? ''
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : ''
  return (first + last).toUpperCase()
}
