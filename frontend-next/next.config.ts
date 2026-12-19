import path from 'node:path'
import type { NextConfig } from 'next'

/**
 * Where this app is served. `/crm-next` while it runs next to the Vue app, `/crm`
 * at cutover (docs/MIGRATION_PLAN.md). Read at build time: Next.js inlines it into
 * the client bundles, so changing it needs a rebuild.
 */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '/crm-next'

/**
 * Local development only: the Frappe server (`bench start`, usually :8000). In
 * production nginx sends these paths to Frappe and never to Next.js, so the
 * rewrites below are not added to a production build.
 */
const frappeDevUrl = process.env.FRAPPE_DEV_URL?.replace(/\/+$/, '')

/** The Vue app, which serves first-run setup and the pages not migrated yet. */
const vueAppBase = process.env.NEXT_PUBLIC_VUE_APP_BASE ?? '/crm'

/** Frappe paths the browser calls directly (same origin, see ADR-003). */
const frappePaths = [
  '/api/:path*',
  '/assets/:path*',
  '/files/:path*',
  '/private/files/:path*',
  '/login',
  '/update-password',
  '/app/:path*',
  // Not at cutover, when this app takes over the Vue app's path.
  ...(vueAppBase === basePath ? [] : [vueAppBase, `${vueAppBase}/:path*`]),
]

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  // The microphone is for browser calling (Twilio / Exotel), same as the Vue app.
  { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), microphone=(self)' },
]

const nextConfig: NextConfig = {
  basePath,
  // Docker builds set NEXT_OUTPUT=standalone. Left off by default because creating
  // the standalone folder on Windows needs symlink rights (Developer Mode).
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
  poweredByHeader: false,
  reactStrictMode: true,

  // Data fetching is dynamic by default under Cache Components: nothing is cached
  // unless marked `'use cache'`. Never mark anything that reads the session or
  // returns per-user data (docs/ARCHITECTURE_DECISIONS.md, ADR-005).
  cacheComponents: true,
  partialPrefetching: true,

  turbopack: {
    // This app has its own yarn.lock; without this Turbopack picks the repo root's.
    root: path.resolve(__dirname),
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },

  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }]
  },

  async rewrites() {
    if (process.env.NODE_ENV === 'production' || !frappeDevUrl) return []
    return frappePaths.map((source) => ({
      source,
      destination: `${frappeDevUrl}${source}`,
      basePath: false as const,
    }))
  },
}

export default nextConfig
