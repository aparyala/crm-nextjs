# Migration Plan — Vue 3 → Next.js

The goal: the same CRM, with the same URLs, the same backend and the same behaviour,
running on a Next.js + React frontend. The Vue app stays in place and keeps serving
production until the Next.js app has proven parity.

Inputs: [MIGRATION_AUDIT.md](./MIGRATION_AUDIT.md), [FRONTEND_ROUTE_INVENTORY.md](./FRONTEND_ROUTE_INVENTORY.md),
[API_INVENTORY.md](./API_INVENTORY.md), [COMPONENT_MAPPING.md](./COMPONENT_MAPPING.md),
[ARCHITECTURE_DECISIONS.md](./ARCHITECTURE_DECISIONS.md).

---

## 0. Before any code: decisions the owner must make

These block Phase 2. Details in the ADRs.

1. **Fork vs upstream (ADR-001).** After this migration, upstream `frappe/crm` frontend
   changes can't be merged in any more. Confirm the team accepts maintaining its own frontend.
2. **Insights dashboards (ADR-012).** Rebuild, iframe, or drop for now?
3. **Ask Flow / automation engine (ADR-013).** These depend on Frappe framework APIs
   (`frappe.flow`, `frappe.automation_engine`) that are still changing upstream. In scope
   for parity or not?
4. **A bench for development.** The Vue app (and any real integration test) needs a
   Frappe v16 bench with this app installed. There isn't one on this machine
   (`../../frappe/ui` is missing). The docker setup in `docker/` or `.devcontainer/`
   can provide one.

---

## 1. Coexistence model

```
Browser ──▶ reverse proxy (nginx)
              ├── /crm-next/*     ──▶ Next.js  (new app, during migration)
              ├── /crm/*          ──▶ Frappe   (Vue app, unchanged)
              ├── /api/*, /app/*, /assets/*, /files/*, /private/files/*,
              │   /login, /crm-form/*, everything else ──▶ Frappe
              └── /socket.io/*    ──▶ Frappe socketio
```

- Same origin, so Frappe's `sid` cookie reaches both apps with no extra work (ADR-003).
- Next.js runs with `basePath: '/crm-next'`. At cutover it switches to `/crm` and the
  proxy sends `/crm/*` to Next.js. **Rollback = point `/crm/*` back at Frappe.** The Vue
  build stays in `crm/public/frontend` until the cleanup phase.
- No changes to the backend beyond the one additive boot method (ADR-004).

---

## 2. Phases

Every phase ends with: TypeScript clean, lint clean, unit tests passing, the relevant
Playwright specs passing **against a real bench**, and the feature matrix updated.

### Phase 1 — Audit ✅ (this set of docs)

### Phase 2 — Foundation
- Create `frontend-next/` (Next.js App Router, TS strict, Tailwind, shadcn/ui).
- The app's own theme in `src/styles/theme.css`, light and dark. No frappe-ui (ADR-017).
- Frappe API client (`src/lib/frappe/`): browser client, server client, error parsing
  (`_server_messages`, `exc_type`), CSRF header, upload with progress, typed method
  wrappers with Zod.
- Boot: add `crm.api.session.get_boot` (wraps the existing `get_boot()` and the
  permission/password logic from `crm/www/crm.py`). Python test for it.
- Auth: middleware cookie check → `/login?redirect-to=/crm-next`; `(crm)` layout fetches
  boot on the server and passes it to a client `BootProvider`.
- `__()` translation helper reading boot messages.
- Socket provider (single connection, ref-counted subscriptions, `refetch_resource` → query
  invalidation registry).
- Port the pure utils from `frontend/src/utils` with their Vitest tests.
- Docker: add a `frontend-next` service and nginx config for the coexistence routing.
- CI: lint, typecheck, unit tests, build for `frontend-next/`. The bench-based workflows
  were removed (ADR-016), so run the Python and Playwright tests on a local bench.

**Exit:** a logged-in user opens `/crm-next`, sees the shell with the sidebar and their
name, a non-CRM user gets Not Permitted, a guest gets sent to `/login`. Tests for each.

### Phase 3 — Shared engines (everything else depends on these)
1. **Views engine:** `crm.api.doc.get_data`, list + kanban + group-by, filters, quick
   filters, sort, columns, saved views, pagination, bulk actions.
2. **Form engine:** `FieldLayout` (tabs/sections/columns), all 17 controls, Grid,
   `depends_on`, mandatory, fetch-from, side panel.
3. **Form Scripts engine** with the compatibility layer (ADR-008). Test it against real
   scripts exported from production.
4. Global modals, dialogs, toast, command palette shell.

**Exit:** Leads list fully works (all three view types, filters, views) and a Lead page
shows its fields and saves edits, with Form Scripts firing.

### Phase 4 — Records
Leads → Contacts → Organizations → Deals (incl. conversion, contacts, products, lost
reason) → Notes → Tasks → Call Logs. Mobile variants for each detail page in the same
step, not later.

### Phase 5 — Activities and communication
Timeline, emails (TipTap, templates, scheduled send, signatures), comments + mentions,
notes, tasks, attachments, data tab, WhatsApp, notifications.

### Phase 6 — Telephony
Twilio (device init, in/out calls, controls, mic permission, status, call log notes and
tasks). Exotel separately (it runs on socket events, not a browser SDK).

### Phase 7 — Home and dashboards
Home, brief, 13 widgets, grid layout editing and saving, Dashboard page + charts,
Insights (per ADR-012), Ask Flow (per ADR-013).

### Phase 8 — Settings
25 settings pages. Each is mostly independent, so this can be spread across people.
Workflow automation builder (`@xyflow/react`) is the largest. Verify by opening every
existing `Automation Flow` record and saving it back with no diff.

### Phase 9 — Setup, data import, the rest
Setup flow, Welcome, Data Import wizard (needs `@framework/ui/DataImport` rebuilt),
legacy import, PWA (Serwist), keyboard shortcuts, telemetry.

### Phase 10 — Verification and cutover
- Write `docs/MIGRATION_VERIFICATION.md` from the feature matrix. Each row: test or
  manual check, who verified, date.
- Run the full Playwright suite against `/crm-next`, then against `/crm` with the proxy
  switched, on staging.
- Cutover: change `basePath` to `/crm`, switch the proxy, keep the Vue build deployable.
- Watch errors for an agreed period (e.g. two weeks).

### Phase 11 — Cleanup (only after the watch period)
Remove the Vue app, `[tool.bench.assets]`, the `frappe-ui` submodule if unused, the Vue
CI jobs. Update `AGENTS.md`.

---

## 3. Testing approach

| Layer | Tool | Against |
|---|---|---|
| Pure utils | Vitest | Ported from the existing 53 test files |
| Hooks, stores, components | Vitest + React Testing Library + happy-dom | Mocked fetch (unit only) |
| API client | Vitest | Mocked fetch with real Frappe response samples recorded from a bench |
| Integration and e2e | Playwright | **Real bench, no mocks.** Reuse the existing `e2e/` setup (auth setup project, single worker), pointed at `/crm-next` via `BASE_URL` |
| Backend | Existing Python tests | Unchanged, plus a test for the new boot method |

The existing 6 Playwright specs (login, lead, deal, convert, email, list pagination)
should pass against both apps. That's the first parity check.

---

## 4. Rough size

About 79k lines of Vue/JS, plus the `@framework/ui` components. React ports usually end
up a similar size. This is a team project of several months, not a quick job. The
shared engines in Phase 3 carry most of the risk. Once they're solid, the record pages
and settings move much faster.

---

## 5. Rollback

| Stage | Rollback |
|---|---|
| Before cutover | Nothing to roll back. Vue serves `/crm`, Next.js is only on `/crm-next` |
| After cutover | Point the proxy's `/crm/*` back at Frappe. The Vue build is still in place. No data changes are involved, because both frontends use the same backend methods |
| After cleanup | Redeploy the last release tag that has the Vue build. Keep that tag documented |

The one backend change (the boot method) is additive, so it doesn't need rolling back.
