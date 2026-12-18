# Frontend Route Inventory

Source: `frontend/src/router.js`. Router base is `/crm` (`createWebHistory('/crm')`), so
every path below is served at `/crm<path>`.

The Next.js app must keep these URLs working exactly, because users bookmark them and
other places link to them (notifications, emails, digest mails, the command palette,
Frappe's app switcher).

---

## 1. SPA routes

| Name | Path | Aliases | Page | Params / query / hash | Notes |
|---|---|---|---|---|---|
| Home | `/` | — | `Home.vue` | — | Desktop: may redirect to the user's landing page on first load. Mobile: redirects to the default view |
| Notifications | `/notifications` | — | `MobileNotification.vue` | — | Mobile notifications page |
| Dashboard | `/dashboard` | — | `Dashboard.vue` | — | |
| Leads | `/leads/view/:viewType?` | `/leads` | `Leads.vue` | `viewType` = `list` \| `kanban` \| `group_by` \| view name/label; `?view=<CRM View Settings name>` | View resolution, see §3 |
| Lead | `/leads/:leadId` | — | `Lead.vue` / `MobileLead.vue` | hash = active tab (`#activity`, `#emails`, …) | Hash defaults to `localStorage.lastLeadTab` or `activity` |
| Deals | `/deals/view/:viewType?` | `/deals` | `Deals.vue` | same as Leads | |
| Deal | `/deals/:dealId` | — | `Deal.vue` / `MobileDeal.vue` | hash = active tab | Hash defaults to `localStorage.lastDealTab` or `activity` |
| Notes | `/notes/view/:viewType?` | `/notes` | `Notes.vue` | same as Leads | |
| Tasks | `/tasks/view/:viewType?` | `/tasks` | `Tasks.vue` | same as Leads | |
| Contacts | `/contacts/view/:viewType?` | `/contacts` | `Contacts.vue` | same as Leads | |
| Contact | `/contacts/:contactId` | — | `Contact.vue` / `MobileContact.vue` | — | |
| Organizations | `/organizations/view/:viewType?` | `/organizations` | `Organizations.vue` | same as Leads | |
| Organization | `/organizations/:organizationId` | — | `Organization.vue` / `MobileOrganization.vue` | — | |
| Call Logs | `/call-logs/view/:viewType?` | `/call-logs` | `CallLogs.vue` | same as Leads | |
| Data Imports | `/data-import/view/:viewType?` | `/data-import` | `DataImports.vue` | same as Leads | |
| NewDataImport | `/data-import/doctype/:doctype?` | — | `DataImport.vue` | `doctype` | Shares a component instance with `DataImport` (`meta.viewKey`) so the wizard stays mounted when the URL changes after first save |
| DataImport | `/data-import/:importName` | — | `DataImport.vue` | `importName` | |
| Welcome | `/welcome` | — | `Welcome.vue` | — | |
| Setup | `/setup` | — | `Setup.vue` | — | Guided setup for System Managers |
| Invalid Page | `/:invalidpath` | — | `InvalidPage.vue` | — | Catch-all for one-segment unknown paths |
| Not Permitted | `/not-permitted` | — | `NotPermitted.vue` | — | |

Watch out: `/:invalidpath` is declared **before** `/not-permitted`. Vue Router ranks
static paths higher, so `/not-permitted` still wins. Next.js does the same with static
segments over dynamic ones, so this carries over naturally.

### Settings is not a route
Settings opens as a modal (`showSettings`, `activeSettingsPage` in
`composables/settings.js`), with 25 pages (see the audit). Form Scripts can open it
with `crm.openSettings(page)`. Keep it a modal in React. Deep links could be added later
with a query param, but that would be new behaviour, so it's out of scope for parity.

---

## 2. Navigation guard (`router.beforeEach`)

Runs in this order. The React version has to give the same results.

1. **Not logged in** (no `user_id` cookie, or it's `Guest`) → full page redirect to
   `/login?redirect-to=/crm`.
2. **Setup pending** (`window.crm_setup_pending`) → redirect to `Setup`, checked once per
   page load. If setup isn't pending, visiting `/setup` sends you to `Home`.
3. Waits for `users` (`crm.api.session.get_users`) to load. A `PermissionError` is
   tolerated, anything else cancels navigation.
4. **Not a CRM user** → `Not Permitted`. A CRM user visiting `Not Permitted` → `Home`.
5. **Home on mobile** (`innerWidth < 768`) → default view's route, or `Leads`.
6. **Home on first load** (desktop) → the user's landing page (`utils/landingPage.js`,
   `crm.api.home.set_landing_page`), unless it's `Home` itself.
7. **Lead / Deal without hash** → add `#<last tab>` from localStorage.
8. **List routes without `?view`** → view resolution (§3).

In Next.js:
- Steps 1, 2 and 4 belong in **middleware + the server `(crm)` layout** (cookie check,
  then the boot call, which also says whether the user is a CRM user).
- Steps 5–8 depend on `innerWidth`, localStorage or the views list, so they stay
  **client-side** (a small client redirect component in the relevant layouts).

---

## 3. View resolution for list routes

Applies to Leads, Deals, Contacts, Organizations, Notes, Tasks, Call Logs and Data Imports
when there's no `?view=` in the URL.

```
doctypeMap = {
  Leads: 'CRM Lead', Deals: 'CRM Deal', Contacts: 'Contact',
  Organizations: 'CRM Organization', Notes: 'FCRM Note', Tasks: 'CRM Task',
  'Call Logs': 'CRM Call Log', 'Data Imports': 'Data Import'
}
```

- **No `viewType`:**
  1. If the user has a global default view for this route (`getDefaultView(routeName)`)
     that is a custom view → go to `/<route>/view/<its type>?view=<its name>`.
  2. Otherwise take the type of the default view, or else the first standard view
     (`list`, `kanban`, `group_by`) marked `is_default` for that doctype.
  3. Go to `/<route>/view/<type>`, keeping the query.
- **`viewType` is not a standard type:** treat it as a view name or label. If found →
  `/<route>/view/<view.type>?view=<view.name>`, otherwise → `/<route>/view/list`.
- **Standard `viewType`:** continue as is.

This logic should be a pure TS function with unit tests, used by a client component.

---

## 4. Non-SPA routes that must keep working

These are served by Frappe, not by the SPA. The reverse proxy must keep sending them to
Frappe.

| Path | Served by | Notes |
|---|---|---|
| `/login`, `/logout`, `/update-password` | Frappe | CRM sends users here |
| `/crm-form/<route>` | `crm/www/crm_form.py` + `.html` (Jinja) | Public web forms, guest access, CSP headers. **Not migrated** |
| `/api/method/*`, `/api/resource/*`, `/api/v2/*` | Frappe | All data access |
| `/app/*`, `/desk/*` | Frappe Desk | Admin UI, ERPNext |
| `/assets/*` | Frappe (nginx in production) | Includes `/assets/crm/manifest/*` PWA icons and `/assets/crm/images/logo.svg` |
| `/files/*`, `/private/files/*` | Frappe | Private files need the session |
| `/socket.io/*` | Frappe socketio service (port 9000 in dev) | Realtime |
| `/crm/*` | **Today:** Frappe (`crm.html`). **After cutover:** Next.js | |

---

## 5. Proposed Next.js route tree

```
src/app/
  layout.tsx                         root html, fonts, providers
  (crm)/
    layout.tsx                       server: session check + boot fetch + CRM user check
    page.tsx                         Home
    dashboard/page.tsx
    notifications/page.tsx
    leads/page.tsx                   → redirects to /leads/view (client view resolution)
    leads/view/[[...viewType]]/page.tsx
    leads/[leadId]/page.tsx
    deals/…                          same shape as leads
    contacts/…, organizations/…
    notes/page.tsx, notes/view/[[...viewType]]/page.tsx
    tasks/…, call-logs/…
    data-import/page.tsx
    data-import/view/[[...viewType]]/page.tsx
    data-import/doctype/[[...doctype]]/page.tsx
    data-import/[importName]/page.tsx
    welcome/page.tsx
    setup/page.tsx
    not-permitted/page.tsx
  not-found.tsx                      replaces /:invalidpath
```

`basePath` is `/crm` at cutover. During the migration it's `/crm-next`, so both apps can
run side by side (see ADR-002).

Two things to handle carefully:
- `/data-import/doctype/:doctype?` and `/data-import/:importName` share one mounted page
  in Vue. In Next.js, put the wizard in a shared `data-import/layout.tsx` so it keeps its
  state when the URL changes.
- `[[...viewType]]` is an optional catch-all. It should only accept one segment;
  anything longer goes to `notFound()`.
