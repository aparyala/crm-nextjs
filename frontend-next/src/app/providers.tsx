'use client'

import { QueryClientProvider } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { Toaster } from 'sonner'
import { BootProvider } from '@/lib/boot/boot-provider'
import type { Boot } from '@/lib/boot/schema'
import { createQueryClient } from '@/lib/query-client'
import { SocketProvider } from '@/lib/socket/socket-provider'
import { useColorScheme } from '@/stores/color-scheme'

/** Everything a logged-in CRM page needs on the client. */
export function CrmProviders({ boot, user, children }: { boot: Boot; user: string; children: ReactNode }) {
  // One QueryClient per browser tab, created once (not per render).
  const [queryClient] = useState(createQueryClient)
  const initColorScheme = useColorScheme((s) => s.init)
  const resolved = useColorScheme((s) => s.resolved)

  useEffect(() => initColorScheme(), [initColorScheme])

  return (
    <QueryClientProvider client={queryClient}>
      <BootProvider boot={boot} user={user}>
        <SocketProvider>{children}</SocketProvider>
        <Toaster position="bottom-right" theme={resolved} />
      </BootProvider>
    </QueryClientProvider>
  )
}
