/**
 * The Frappe socket.io URL, worked out exactly like the Vue app does
 * (frontend/src/socket.js):
 *
 *  - Behind the reverse proxy (no port in the page URL): same origin, https,
 *    namespace = site name.
 *  - In development (page on a port, e.g. :3000): Frappe's socketio port on the same
 *    host (9000 by default), http.
 */
export function socketUrl(
  location: { hostname: string; port: string },
  siteName: string,
  socketioPort?: number | string | null,
): string {
  const port = location.port ? `:${socketioPort || 9000}` : ''
  const protocol = port ? 'http' : 'https'
  return `${protocol}://${location.hostname}${port}/${siteName}`
}
