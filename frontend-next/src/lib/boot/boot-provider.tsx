'use client'

import { createContext, useContext, useState, type ReactNode } from 'react'
import { setCsrfToken } from '@/lib/frappe/browser-client'
import { setTranslatedMessages } from '@/lib/i18n/translate'
import '@/lib/i18n/global'
import type { Boot } from './schema'

interface BootContextValue {
  boot: Boot
  /** The logged-in user's name (email), from the session. */
  user: string
}

const BootContext = createContext<BootContextValue | null>(null)

/**
 * Hands the server-loaded boot data to Client Components, and sets up the two
 * browser-wide things that depend on it: the CSRF token for API calls and the
 * translation messages for `__()`.
 *
 * The setup runs during the first render (in a state initialiser), not in an
 * effect, so children rendering in the same pass already translate correctly.
 */
export function BootProvider({ boot, user, children }: BootContextValue & { children: ReactNode }) {
  const [value] = useState(() => {
    setCsrfToken(boot.csrf_token)
    setTranslatedMessages(boot.translated_messages)
    return { boot, user }
  })

  return <BootContext.Provider value={value}>{children}</BootContext.Provider>
}

function useBootContext() {
  const ctx = useContext(BootContext)
  if (!ctx) throw new Error('useBoot() must be used inside <BootProvider>')
  return ctx
}

export function useBoot(): Boot {
  return useBootContext().boot
}

export function useSessionUser(): string {
  return useBootContext().user
}
