import type { Metadata, Viewport } from 'next'
import { Suspense, type ReactNode } from 'react'
import { colorSchemeBootScript } from '@/stores/color-scheme'
import '@/lib/i18n/global'
import './globals.css'

export const metadata: Metadata = {
  title: 'Frappe CRM',
  description: 'Modern & 100% Open-source CRM tool to supercharge your sales operations',
  robots: { index: false, follow: false },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // data-theme is set before paint by the inline script, so React mustn't complain
    // that the server sent <html> without it.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: colorSchemeBootScript }} />
      </head>
      <body>
        {/* Pages read the session cookie, so they render per request. Under Cache
            Components that work must sit inside a Suspense boundary; the static
            shell is just this empty page. */}
        <Suspense fallback={<div className="h-screen bg-surface-base" />}>{children}</Suspense>
      </body>
    </html>
  )
}
