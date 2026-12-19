# Architecture Decisions — Next.js Migration

Each record says what was decided, why, and what it costs. **Status** is one of
*Proposed* (needs sign-off), *Accepted*, or *Open* (needs an owner decision).

---

## ADR-001 — Divergence from upstream Frappe CRM
**Status:** Open

This repo is Frappe CRM. Upstream (`frappe/crm`) ships frontend changes all the time.
Once the frontend is React, those changes can't be merged in. Each one would have to
be re-implemented by hand. Backend changes (`crm/`) can still be merged as before, as
long as the frontend keeps calling the same methods.

There are also licence points: the app is AGPLv3 (`hooks.py`) / GPL-3.0
(`package.json`). The React frontend is a derivative work and stays under the same
licence.

**Needs:** the owner's confirmation that maintaining a separate frontend is acceptable.

---

## ADR-002 — Separate `frontend-next/` app, side by side with Vue
**Status:** Proposed

- New app in `frontend-next/` with its own `package.json`, outside the bench asset
  pipeline. `frontend/` stays untouched.
- `basePath: '/crm-next'` during migration, `/crm` at cutover.
- `output: 'standalone'` for a small Docker image.
- **Not** a static export. Static export would lose middleware and server-side session
  checks, which this design relies on.

Cost: two frontends in CI and Docker for the length of the migration.

---

## ADR-003 — Same origin behind a reverse proxy; the browser talks to Frappe directly
**Status:** Proposed

- nginx in front of everything. `/crm-next/*` (later `/crm/*`) goes to Next.js; all
  else goes to Frappe as listed in the route inventory.
- The browser calls `/api/method/*` and `/api/resource/*` **directly on Frappe** (same
  origin, `credentials: 'include'`). Next.js does **not** proxy API calls.
  - No privileged proxy, so there's no risk of forwarding arbitrary URLs.
  - Frappe still does every permission check.
  - The `sid` cookie stays HttpOnly and never passes through JavaScript.
- Next.js server code (middleware, server components) talks to Frappe on the internal
  network (`FRAPPE_INTERNAL_URL`), forwarding **only** the `sid` cookie, plus the
  `Host` header Frappe needs to pick the site. Nothing else from the incoming request
  is forwarded.
- Server-side fetches use `cache: 'no-store'`. Authenticated responses must never land
  in Next's data cache or any shared cache.

Rejected: a separate domain for Next.js. It would need cross-site cookies, CORS and
`SameSite=None`, which is more fragile and less safe.

---

## ADR-004 — Boot data through a new whitelisted method
**Status:** Accepted (built in Phase 2)

Today `crm/www/crm.py → get_context()` checks permission, redirects users without a
password, queues demo data and builds `get_boot()`, and Jinja puts it on `window`.
Next.js has no Jinja step.

Decision: add `crm.api.session.get_boot` (whitelisted, GET, logged-in users only).
It returns one of:
1. `{ boot: <get_boot()> }`, the same dict the Vue app gets on `window`;
2. `{ redirect: <set password link> }` instead of raising a redirect, when the user
   must set a password first;
3. `{ not_permitted: true, csrf_token }` when `check_app_permission()` fails. Only the
   token is sent, so the "Access Denied" page can log the user out (logout is a POST
   and needs it). Nothing else about the site goes to them.

Guests never reach it (Frappe refuses non-guest methods with a 403), and that 403 is
how the Next.js layout spots an expired session. It queues demo data the same way as
the page.

To share the set-password logic, `crm.py` got one small refactor:
`get_set_password_link()` was pulled out of `redirect_to_set_password()`, which now
calls it. Behaviour of the Vue page is unchanged. The `(crm)` server layout calls the
method once per request and hands the result to a client `BootProvider`.

Note: `get_context_for_dev` already returns `get_boot()`, but it's guest-allowed and
dev-only, so it isn't suitable.

This and the refactor are the **only** backend changes in the plan. Tests:
`crm/tests/test_session_boot.py`.

---

## ADR-005 — Rendering strategy
**Status:** Proposed

The brief asks for Server Components by default. In practice this CRM is a very
interactive, logged-in app, and most screens update live. So:

- **Server Components:** root and `(crm)` layouts (session check, boot fetch),
  page shells, static parts of the sidebar, Not Permitted, Welcome.
- **Client Components:** list views, kanban, record pages, forms, modals, editors,
  activities, telephony, automation builder, maps, settings, home grid.
- Record pages do **not** server-render record data. Form Scripts (ADR-008) must run on
  the document before it's shown (`onLoad`, `onRender`), and they only run in the
  browser. Server-rendering the record first would show un-scripted values and then
  change them.
- Heavy client libraries (Twilio, Leaflet, xyflow, TipTap, charts) load with
  `next/dynamic` so they're only downloaded on the screens that use them.
- `cacheComponents` is on (the Next.js 16.5 default for new apps). Under it, data
  fetching is dynamic unless marked `'use cache'`, so per-user data is never cached
  by default. Rule: **never** put `'use cache'` on anything that reads cookies, the
  session or boot data, or returns records. Only truly public, user-independent data
  (none so far) may be cached.

---

## ADR-006 — One shared Socket.IO connection
**Status:** Proposed

- `SocketProvider` opens one connection to Frappe's socketio
  (`/{site_name}` namespace, `withCredentials: true`, same reconnect settings as
  `socket.js`). Through the proxy it's `/socket.io/` on the same origin, so in
  production `socketio_port` isn't needed.
- `useSocketEvent(event, handler)` keeps one listener per event and fans out to
  subscribers, so components mounting and unmounting never stack duplicate listeners.
- `useDocSubscription(doctype, name)` emits `doc_subscribe` / `doc_unsubscribe` with
  reference counting.
- Realtime events invalidate TanStack Query keys. They don't write their own copy of the
  data. `refetch_resource` goes through the cache-key registry (API_INVENTORY §6).

---

## ADR-007 — Automation flows keep their saved format
**Status:** Proposed

The builder saves `Automation Flow` docs, which the Frappe automation engine runs. The
React builder reads and writes **the same doc fields**. `@xyflow/react` node and edge
state is built from the doc and turned back into the doc using the ported
`workflowGraph.js` / `workflowEdges.js` / `workflowSteps.js` logic, not saved directly.

Test: load every existing `Automation Flow`, save it without edits, and compare: no diff.

---

## ADR-008 — Form Scripts keep working through a compatibility layer
**Status:** Proposed, high risk

CRM Form Scripts are JS classes stored in the database and run with `new Function()`.
Customers write them against today's contract (see `.pi/SPEC.md`,
`.pi/feats/form-scripting/guide.md`). They must keep working without edits.

The React engine provides the same contract:
- Same class-name rules (doctype without spaces; other classes = child tables).
- Same lifecycle and field-change method names (`onLoad`, `onRender`, `onValidate`,
  `onSave`, `onError`, `<fieldname>()`, `<table>_add`, `<table>_remove`, …), run in the
  same order (file scripts, then DB scripts, one after another).
- `this.doc` as a Proxy over the current doc, with `trigger()` and `getRow()`.
- `setFieldProperty`, `setFieldProperties`, `removeFieldProperty`, `getField`,
  `setFieldHtml`, `actions`, `statuses`, `getMeta`.
- Helpers injected as `new Function` parameters: `call`, `toast`, `createDialog`,
  `formDialog`, `socket`, `throwError`, `crm.makePhoneCall`, `crm.openSettings`.
- **`router` shim.** Scripts use Vue Router's API (`router.push`, `router.replace`,
  `router.currentRoute.value.path`, `router.previousRoute`). The shim exposes those names
  on top of Next's router. `currentRoute` is a getter object with a `.value` field, so
  existing scripts don't break.
- The engine core (proxy, triggers, overrides) is framework-free TS. React connects to it
  through a small store (`useSyncExternalStore`), so it can be unit-tested on its own.

Test: export all enabled `CRM Form Script` records from a production-like site and run
each one against both engines in a test harness. Same calls, same results.

---

## ADR-009 — File uploads
**Status:** Proposed

Same as today: `POST /api/method/upload_file` as `multipart/form-data` with
`X-Frappe-CSRF-Token`, using XHR so upload progress works (fetch can't report upload
progress). Private files stay private: download links point to `/private/files/...` and
Frappe checks access. Nothing gets copied or cached by Next.js.

---

## ADR-010 — Translations
**Status:** Proposed, one thing to check

Keep the `__('text {0}', [arg], context)` function with the same signature, reading
`translated_messages` from boot. Expose it as a plain import and also on `window.__`,
because Form Scripts call `__()`.

To check: CI runs `bench generate-pot-file --app crm`
(`.github/helper/update_pot_file.sh`). Confirm Frappe's extractor scans `.tsx` files
and finds `__()` calls there. If it doesn't, the new frontend's strings will silently
drop out of `main.pot`. Possible fix: a small extraction script, or adjusting the
bench extractor config.

---

## ADR-011 — PWA with Serwist
**Status:** Proposed

`next-pwa` is no longer maintained, so use Serwist (`@serwist/next`). Keep the same
manifest (name, `start_url: /crm`, `display: standalone`, icons in
`/assets/crm/manifest/`) and auto-update behaviour.

Caching rules:
- Precache only the Next.js build's static assets.
- `/api/*`, `/files/*`, `/private/files/*` and HTML pages: **NetworkOnly**. Never cache
  authenticated responses in the service worker.
- On logout, clear the service-worker caches.

Today's Vite PWA doesn't offer offline record access, so the new one won't either.

---

## ADR-012 — Insights dashboards
**Status:** Open

Today, `InsightsDashboard.vue` uses `@framework/ui/island` to mount the Insights app's
own Vue bundle inside the CRM page. React can't mount a Vue component directly.
Options:
1. **iframe** the Insights dashboard page. Quickest, but styling and sizing are harder.
2. Mount the Island's Vue bundle into a React-owned `<div>` (two frameworks on one page).
3. Leave it out of the first release and keep the native CRM Dashboard.

**Needs:** owner decision. Option 1 is the safest starting point.

---

## ADR-013 — Features built on Frappe framework APIs
**Status:** Open

The workflow automation builder (`frappe.automation_engine.api.*`) and Ask Flow
(`frappe.flow.api.*`, `flow:*` socket events) use APIs that live in the Frappe framework
and aren't in this repo. They're probably still changing upstream. They'll be
migrated with the same methods, but their contracts must be read from the Frappe
source in the bench, and pinned to the Frappe version in use.

**Needs:** confirmation that both are in scope for parity.

---

## ADR-014 — Mobile
**Status:** Proposed

Today the router chooses `Mobile*.vue` pages by width when the route loads. In Next.js,
each detail page renders one client component that picks the desktop or mobile version
with a `useIsMobile()` hook (same 768 px breakpoint). Switching only happens on load, as
today, to avoid remounting forms in the middle of an edit.

---

## ADR-015 — Server state vs UI state
**Status:** Proposed

- Server data → TanStack Query only. Query keys follow
  `['frappe', 'method', <path>, params]` and `['frappe', 'doc', doctype, name]`.
- UI state → Zustand (sidebar, open modal, settings page, theme, command palette).
- The open document being edited is one exception: it lives in the Form Script engine's
  store (ADR-008), seeded from the doc query, because scripts mutate it directly. Saving
  writes it back through a mutation and updates the query cache.
- Mutations invalidate the matching list and doc keys. Realtime events do the same.

---

## ADR-016 — No bench-based tests in CI

**Status:** Accepted (project owner's decision)

Removed the workflows that set up a Frappe bench: Server, Migration and UI Tests
(Playwright), with the actions and helper files only they used.

What CI still runs: lint, typecheck, unit tests and build for both frontends, and the
linters.

Cost: CI no longer catches a broken Python API, a failing patch or a broken login flow. The
tests themselves are still in `crm/tests` and `e2e/`, so run them on a local bench before
merging backend changes, and before cutover.

---

## ADR-017 — Our own theme, no frappe-ui

**Status:** Accepted (project owner's decision)

The Next.js app doesn't use frappe-ui in any form: not the package, and not its design
tokens or class names. Components are Radix and shadcn/ui, and the theme is
`frontend-next/src/styles/theme.css`.

Still shared with the Vue app, because these are behaviour and not styling: the saved
light/dark choice (`theme` in `localStorage`), and the `refetch_resource` cache keys the
backend may send.

Cost: the two apps look different while both are live. The Vue app keeps frappe-ui until
it's removed at cutover.
