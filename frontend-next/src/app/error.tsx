'use client'

import { CircleX } from 'lucide-react'
import { Button } from '@/components/ui/button'

/**
 * Shown when a page or the CRM layout fails, e.g. Frappe can't be reached while
 * boot data loads. Lives above the (crm) layout so it catches that layout's errors
 * too. Shows no error details: in production Next.js only passes a digest, which
 * matches the entry in the server log.
 */
export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const digest = error instanceof Error ? (error as Error & { digest?: string }).digest : undefined
  return (
    <div className="grid h-screen place-items-center bg-surface-base px-4 text-center">
      <div className="flex max-w-md flex-col items-center gap-3">
        <CircleX className="size-12 text-ink-red-4" aria-hidden="true" />
        <h1 className="text-2xl font-semibold text-ink-gray-8">Something went wrong</h1>
        <p className="text-p-base text-ink-gray-5">
          The CRM could not be loaded. The server may be restarting; please try again in a moment.
        </p>
        {digest && <p className="text-xs text-ink-gray-4">Reference: {digest}</p>}
        <Button variant="solid" size="md" onClick={() => retry()}>
          Try again
        </Button>
      </div>
    </div>
  )
}
