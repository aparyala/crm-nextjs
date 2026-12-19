import 'server-only'
import { z } from 'zod'

/**
 * Server-only settings. None of these reach the browser (no NEXT_PUBLIC_ prefix).
 *
 * FRAPPE_INTERNAL_URL  How the Next.js server reaches Frappe on the internal network,
 *                      e.g. http://backend:8000 in Docker, http://127.0.0.1:8000 in dev.
 * FRAPPE_SITE_NAME     The Frappe site to serve, sent as X-Frappe-Site-Name so the
 *                      internal URL doesn't need to match the site's host name.
 */
const schema = z.object({
  FRAPPE_INTERNAL_URL: z
    .string()
    .url()
    .transform((url) => url.replace(/\/+$/, '')),
  FRAPPE_SITE_NAME: z.string().min(1),
})

let cached: z.infer<typeof schema> | null = null

export function serverEnv() {
  if (!cached) {
    const parsed = schema.safeParse(process.env)
    if (!parsed.success) {
      const missing = parsed.error.issues.map((i) => i.path.join('.')).join(', ')
      throw new Error(`frontend-next is missing or has invalid settings: ${missing}. See .env.example.`)
    }
    cached = parsed.data
  }
  return cached
}
