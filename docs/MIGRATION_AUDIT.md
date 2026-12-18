# Migration Audit — Vue 3 → Next.js

Phase 1 of the frontend migration. This file records what exists today, where the
hard parts are, and the full feature matrix. Companion docs:

- [FRONTEND_ROUTE_INVENTORY.md](./FRONTEND_ROUTE_INVENTORY.md) — every route and guard
- [API_INVENTORY.md](./API_INVENTORY.md) — every backend method the Vue app calls
- [COMPONENT_MAPPING.md](./COMPONENT_MAPPING.md) — Vue → React mapping
- [MIGRATION_PLAN.md](./MIGRATION_PLAN.md) — phases, order, exit criteria, rollback
- [ARCHITECTURE_DECISIONS.md](./ARCHITECTURE_DECISIONS.md) — decisions and open questions

Audit date: 2026-12-18. Based on commit `a5927d5`.

---

## 1. Size of the job

| Thing | Count |
|---|---|
| Frontend source files (`.vue/.js/.ts/.jsx` under `frontend/src`) | ~554 |
| Frontend lines of code | ~78,700 |
| Page components (`frontend/src/pages`) | 24 (incl. 5 mobile variants) |
| Component files under `components/` | ~460 (111 in Settings, 109 icons) |
| Pinia stores | 11 (~950 lines) |
| Composables | 31 |
| Distinct backend methods called from the frontend | ~145 (see API inventory) |
| `@frappe.whitelist` methods in `crm/` | 164 |
| CRM DocTypes (`crm/fcrm/doctype`) | 41, plus `domain_enrichment` and `lead_syncing` doctypes |
| Frontend unit test files | 53 (Vitest, pure utils only) |
| Playwright e2e specs | 6 (`e2e/tests`, plus `auth.setup.ts`) |
| Python test modules | 47 (`crm/tests`) |

This is a large app. The pages are thick (Deal.vue alone is ~1,060 lines), and a lot
of behaviour sits in shared components (`FieldLayout`, `Activities`, `ListViews`,
`Settings`) rather than in the pages.

---

## 2. How the current frontend is wired

### 2.1 Build and serving
- Vite builds `frontend/` into `crm/public/frontend`, and the HTML entry is copied to
  `crm/www/crm.html` (`pyproject.toml → [tool.bench.assets]`, `frontend/package.json → build`).
- Frappe serves the SPA at `/crm/*` via `website_route_rules` in `crm/hooks.py`.
- There is **no Node server in production**. Everything is static assets served by Frappe.

### 2.2 Boot data (very important)
`crm/www/crm.py → get_context()` runs on every page load of `/crm` and:
1. Checks `check_app_permission()` and throws `PermissionError` for non-CRM users.
2. Redirects users without a password to the set-password page.
3. Queues demo data for first-time System Managers.
4. Builds `get_boot()` and the `frappe-ui` Vite plugin (`jinjaBootData: true`) injects it
   into the page as `window.*` globals.

Boot keys the frontend reads (`window.*`): `csrf_token`, `site_name`, `socketio_port`,
`sysdefaults`, `timezone`, `translated_messages`, `translated_doctypes`,
`crm_setup_pending`, `needs_password_setup`, `has_automation_engine`,
`is_insights_installed`, `is_fc_site`, `state_options`, `cloud_settings`, plus
`frappe_version`, `read_only_mode`, `is_demo_site`, `demo_data_created`,
`connector_return_pending`, `default_route`.

The Next.js app has no Jinja step, so it needs another way to get this. See ADR-004.

### 2.3 Auth
- Login and logout are Frappe's own: `POST /api/method/login`, `/api/method/logout`.
- Unauthenticated users are sent to Frappe's `/login?redirect-to=/crm` page; the CRM has
  no login page of its own (`router.js` guard).
- "Logged in" is read from the non-HttpOnly `user_id` cookie (`stores/session.js`).
  The real session cookie is Frappe's `sid` (HttpOnly).
- CRM access check: `usersStore().isCrmUser()`, after loading `crm.api.session.get_users`.
- CSRF: `X-Frappe-CSRF-Token` header, token from boot (`window.csrf_token`).

### 2.4 Data access
- All data goes through `frappe-ui` resources: `createResource`, `createListResource`,
  `createDocumentResource`, plus plain `call()`.
- List, kanban and group-by views all go through one endpoint: `crm.api.doc.get_data`.
- Form layouts come from `crm_fields_layout.get_fields_layout` and
  `get_sidepanel_sections`. Field meta comes from `frappe.desk.form.load.getdoctype`
  (`stores/meta.js`).
- frappe-ui caches resources by `cache` key. The backend can force a reload through the
  `refetch_resource` realtime event, which looks up that cache key (see `socket.js`).

### 2.5 Realtime
`frontend/src/socket.js` connects to `{protocol}://{host}:{socketio_port}/{site_name}`
with credentials. Events used:

| Event | Direction | Used for |
|---|---|---|
| `refetch_resource` | server → client | Reload a cached frappe-ui resource by key |
| `doc_subscribe` / `doc_unsubscribe` | client → server | Live doc updates (frappe-ui document resource) |
| `docinfo_update` | server → client | Comments/attachments/assignments on open doc |
| `crm_notification` | server → client | Notification bell |
| `crm_availability_updated`, `crm_availability_statuses_updated` | server → client | User availability dot |
| `whatsapp_message` | server → client | WhatsApp activity tab |
| `exotel_call` | server → client | Exotel incoming/outgoing call UI |
| `crm_quotation_update`, `crm_customer_created`, `crm_product_sync_complete` | server → client | ERPNext sync feedback |
| `crm_demo_data_ready` | server → client | Setup flow |
| `flow:subscribe`, `flow:event`, `flow:resync` | both | "Ask Flow" AI chat stream (`frappe.flow` API) |

### 2.6 Translations
`translation.js` defines `__()` on `window` and Vue globals, reading
`translated_messages` from boot. Strings are extracted to `crm/locale/main.pot` by the
`generate-pot-file` workflow and synced to Crowdin.

### 2.7 Mobile
The router picks a different page component (`MobileLead.vue`, `MobileDeal.vue`, …) when
`window.innerWidth < 768` **at the time the route loads**. There's also a
`MobileLayout.vue` shell and a mobile notifications page. ~20 files branch on
`isMobileView`.

### 2.8 PWA
`vite-plugin-pwa` with `registerType: 'autoUpdate'`, Workbox defaults, 8 MB max file
size, manifest with icons from `/assets/crm/manifest/`. No custom runtime caching rules.

---

## 3. Things that live outside this repo (biggest risk)

The Vue app depends on code that is **not in this repository**:

| Dependency | Where it lives | Used for |
|---|---|---|
| `@framework/ui` (Vue source) | `../../frappe/ui` in a bench (`link:` dependency) | `DataImport`, `SetupFlow`, `ConditionBuilder`, `EmailAccounts`, `Onboarding`, `GroupBy`, `telemetry` (52 imports), `island/Island.vue` |
| `frappe-ui` 1.0.0-rc.2 | npm + git submodule `frappe-ui/` | ~300 imports: Button, Dialog, Dropdown, Combobox, Tooltip, toast, resources, charts, editor, list |
| `frappe.automation_engine.api.*` | Frappe framework (v16) | Workflow automation builder capabilities, trial runs |
| `frappe.flow.api.*` | Frappe framework | "Ask Flow" AI chat |
| Insights app | separate Frappe app | Embedded Insights dashboards through `Island` |

Note: **`../../frappe/ui` does not exist on this machine**, so the current Vue app
can't be built here either. It only builds inside a bench where Frappe v16 is checked
out next to `crm`.

All the `@framework/ui` components are Vue. There's no React version, so each one has to
be rebuilt in React against the same backend methods. That's real extra work which
doesn't show up in the line count of this repo.

---

## 4. Other notable risks

1. **CRM Form Scripts are user-written code stored in the database.** They're
   evaluated with `new Function()` and get Vue-era helpers: `this.doc` proxy,
   `createDialog`, `toast`, `call`, `socket`, `formDialog`, and the **Vue Router
   instance** as `router` (the guide shows `router.currentRoute.value.path`,
   `router.previousRoute`, `router.replace(...)`). Customers' existing scripts must
   keep working. The React engine needs a compatibility layer with the same contract
   (ADR-008). This is also under active development (`.pi/PLAN.md` phases 3B, 4, 5, 6).
2. **Upstream divergence.** This repo is Frappe CRM (upstream `frappe/crm`, GPL/AGPL).
   Once the frontend is React, upstream frontend changes can no longer be merged in.
   Backend changes still can. This is a business decision, not a technical one (ADR-001).
3. **Same-origin cookies.** Frappe's `sid` is HttpOnly and scoped to the site domain.
   Next.js must be on the same origin behind a reverse proxy, or auth gets messy (ADR-003).
4. **`get_boot()` side effects** (permission check, password redirect, demo data queue)
   happen inside page rendering. They need a new home (ADR-004).
5. **Public web forms** (`/crm-form/<route>`, `crm/www/crm_form.*`) are plain Jinja,
   not Vue. They don't need migrating and must keep working.
6. **ERPNext pages** are Desk pages using `public/js/*.js` via `doctype_js`. Not part of
   the SPA, not migrated.

---

## 5. Feature matrix

Status values: **Pending** (not started), **In progress**, **Done** (full workflow
verified against a real backend), **N/A** (stays on Frappe/Jinja, not migrated).

### Core shell
| Feature | Existing implementation | Next.js implementation | Status |
|---|---|---|---|
| Boot data | Jinja `get_boot()` → `window.*` | `crm.api.session.get_boot` (ADR-004), loaded per request in the `(crm)` layout, handed to `BootProvider` | In progress: built, Python test written, not yet run on a bench |
| Authentication | Frappe `/login`, `sid` cookie, `user_id` cookie check | Same Frappe login. The `(crm)` layout checks the session through `get_boot` (no proxy/middleware needed); expired sessions in the browser client also go to `/login` | In progress: guest redirect checked locally; real login not yet |
| CRM access check / Not Permitted | `isCrmUser()` in router guard | `get_boot` answers `not_permitted`; layout shows Not Permitted with working logout | In progress: not yet checked on a bench |
| Set-password redirect | `crm.py → redirect_to_set_password` | Shared `get_set_password_link()`; layout redirects | In progress: not yet checked on a bench |
| Guided setup | `Setup.vue` + `@framework/ui/SetupFlow` + `components/Setup/*` | React rebuild | Pending |
| Welcome page | `Welcome.vue` | React page | Pending |
| Desktop layout, sidebar, header | `Layouts/DesktopLayout`, `AppSidebar`, `AppHeader` | Built: layout, nav items (unmigrated pages open in the Vue app), collapse, user menu (theme, log out). Still to come: header, search, notifications, Flow, saved views, notices, feedback, My settings, availability | In progress |
| Mobile layout | `Layouts/MobileLayout`, `Mobile*.vue` pages | Responsive React components | Pending |
| App menu / app switcher | `Settings/AppMenu`, `frappe.apps.get_apps`, `CRM Dropdown Item` | React | Pending |
| Command palette | `CommandPalette/*`, `crm.api.command_palette.search` | React (cmdk) | Pending |
| Keyboard shortcuts | `useKeyboardShortcuts` | React hook | Pending |
| Theme (light/dark) | `stores/theme.js`, `ThemeSwitcher` | Zustand store, same `theme` key and `data-theme` attribute, set before first paint | In progress: verified in browser; not yet checked against the Vue app side by side |
| Translations `__()` | `translation.js` + boot messages | Same `__()` contract (ADR-010), per-request translator on the server | In progress: unit tested |
| PWA | `vite-plugin-pwa` | Serwist (ADR-011) | Pending |
| Telemetry | `@framework/ui/telemetry` (52 call sites) | React port of the telemetry client | Pending |

### Home and dashboards
| Feature | Existing implementation | Next.js implementation | Status |
|---|---|---|---|
| Home page + brief | `Home.vue`, `components/Home/*`, `crm.api.home.*` | React | Pending |
| Home widgets (13) | `Home/Widgets/*` (Deals, Leads, Tasks, Funnel, Team overview, …) | React components | Pending |
| Home layout editing | `grid-layout-plus`, `home.save_layout` / `reset_layout` | `react-grid-layout`, same layout JSON | Pending |
| Morning digest settings | `home.set_morning_digest` | React | Pending |
| Ask Flow (AI chat) | `FlowChat/*`, `frappe.flow.api.*`, `flow:*` socket events | React | Pending |
| Dashboard page | `Dashboard.vue`, `Dashboard/*`, `crm.api.dashboard.*`, `frappe-ui/charts` | React + chart lib | Pending |
| Insights dashboards | `InsightsDashboard.vue` via `@framework/ui/island` | Open question (ADR-012) | Pending |

### Records
| Feature | Existing implementation | Next.js implementation | Status |
|---|---|---|---|
| Leads list / kanban / group-by | `Leads.vue`, `ListViews/LeadsListView`, `Kanban/*`, `crm.api.doc.get_data` | React list + TanStack Query | Pending |
| Lead detail | `Lead.vue`, `MobileLead.vue` | React page | Pending |
| Lead → Deal conversion | `ConvertToDealModal`, `crm_lead.convert_to_deal` | React modal | Pending |
| Deals list / kanban / group-by | `Deals.vue`, `DealsListView` | React | Pending |
| Deal detail (contacts, products, quotations) | `Deal.vue`, `MobileDeal.vue`, `DealContactDetails` | React | Pending |
| Lost reason | `LostReasonModal` | React | Pending |
| Contacts list + detail | `Contacts.vue`, `Contact.vue`, `MobileContact.vue` | React | Pending |
| Organizations list + detail | `Organizations.vue`, `Organization.vue`, `MobileOrganization.vue` | React | Pending |
| Notes list | `Notes.vue`, `NoteViewModal`, `fcrm_note.set_pinned` | React | Pending |
| Tasks list (list/kanban) | `Tasks.vue`, `TasksListView` | React | Pending |
| Call logs list + detail | `CallLogs.vue`, `CallLogDetailModal` | React | Pending |
| Quick entry / create modals | `LeadModal`, `DealModal`, `ContactModal`, `OrganizationModal`, `QuickEntryModal`, `CreateDocumentModal` | React | Pending |
| Bulk actions, bulk delete | `ListBulkActions`, `BulkDeleteLinkedDocModal`, `doc.delete_bulk_docs` | React | Pending |
| Delete with linked docs | `DeleteLinkedDocModal`, `doc.get_linked_docs_of_document` | React | Pending |
| Assign to / assignments | `AssignTo`, `AssignmentModal`, `frappe.desk.form.assign_to.*` | React | Pending |
| Rename record | `frappe.client.rename_doc` | React | Pending |
| Domain enrichment | `EnrichFromWebsite`, `domain_enrichment.api.*` | React | Pending |
| SLA section | `SLASection.vue` | React | Pending |
| Follow-up | `FollowUp/*` | React | Pending |
| Visited / recent records | `useVisitedRecords`, `recentRecords.js` | React hook | Pending |
| Undo history | `useUndoHistory` | React hook | Pending |
| Unsaved changes warning | `useUnsavedChangesWarning` | React hook | Pending |

### Views, filters, layout
| Feature | Existing implementation | Next.js implementation | Status |
|---|---|---|---|
| Saved views (create, pin, public, default, delete) | `ViewControls`, `ViewModal`, `stores/views.js`, `crm_view_settings.*` | React + TanStack Query | Pending |
| Filters + quick filters | `Filter.vue`, `QuickFilterField`, `ConditionsFilter/*`, `doc.get_quick_filters` | React | Pending |
| Sort, group-by, columns | `SortBy`, `GroupBy` (+ `@framework/ui/GroupBy`), `ColumnSettings` | React | Pending |
| Kanban drag and drop | `Kanban/*`, vuedraggable | dnd-kit | Pending |
| Pagination | list resources, `list-pagination.spec.ts` | TanStack Query | Pending |
| Field layouts (tabs/sections/columns) | `FieldLayout/*`, `get_fields_layout` | React | Pending |
| Side panel layout + editor | `SidePanelLayout`, `SidePanelLayoutEditor`, `get_sidepanel_sections` | React | Pending |
| Field layout editor (quick entry, data fields) | `FieldLayoutEditor`, `DataFieldsModal` | React | Pending |
| Field controls (Link, Grid, Attach, Image, Geolocation, Rating, Duration, Table multiselect, HTML, Password, …) | `Controls/*` (17) | React controls | Pending |
| Child tables (Grid) | `Controls/Grid.vue`, `GridRowModal`, `GridFieldsEditorModal` | React | Pending |
| Fetch-from fields | `utils/fetchFrom.js` | Port as pure TS | Pending |
| `depends_on` / `mandatory_depends_on` | `utils/expressions.js`, `fieldTransforms.js` | Ported to `src/lib/fields/`; the Vue tests run against it | In progress: logic done, not yet used by a form |
| CRM Form Scripts engine | `data/script.js`, `data/document.js`, `scriptHelpers.js` | React engine + compat layer (ADR-008) | Pending |
| `formDialog()` for scripts | `renderFieldLayoutDialog.js`, `FieldLayoutDialog*` | React | Pending |
| Map / geolocation field | Leaflet + draw + locate | React Leaflet | Pending |

### Activities and communication
| Feature | Existing implementation | Next.js implementation | Status |
|---|---|---|---|
| Activity timeline | `Activities/Activities.vue`, `crm.api.activities.get_activities` | React | Pending |
| Emails (compose, reply, templates, schedule send) | `EmailArea`, `EmailEditor`, `CommunicationArea`, `ScheduleSendButton`, `EmailTemplateSelectorModal`, `frappe.core.doctype.communication.email.make` | React + TipTap | Pending |
| Comments with mentions | `CommentBox`, `CommentArea`, `MentionHoverCard`, `crm.api.comment.add_comment` | React + TipTap | Pending |
| Notes | `NoteArea`, `FCRM Note` | React | Pending |
| Tasks | `TaskArea`, `CRM Task` | React | Pending |
| Attachments upload/download/delete | `AttachmentArea`, `FilesUploader/*`, `crm.api.delete_attachment` | React uploader (ADR-009) | Pending |
| Data tab | `Activities/DataFields.vue` | React | Pending |
| Quotations list on deal | `QuotationsList`, `erpnext_crm_settings.get_deal_quotations` | React | Pending |
| WhatsApp messages + templates + reactions | `WhatsAppArea`, `WhatsAppBox`, `WhatsappTemplateSelectorModal`, `crm.api.whatsapp.*` | React | Pending |
| Notifications (bell, mobile page, filters) | `Notifications.vue`, `stores/notifications.js`, `crm.api.notifications.*` | React | Pending |
| Unsubscribed email handling | `crm.api.get_unsubscribed_emails` | React | Pending |

### Telephony
| Feature | Existing implementation | Next.js implementation | Status |
|---|---|---|---|
| Twilio calling (in/out, controls, mic, status) | `Telephony/TwilioCallUI.vue`, `@twilio/voice-sdk`, `twilio.api.generate_access_token` | React client component, same SDK | Pending |
| Exotel calling | `Telephony/ExotelCallUI.vue`, `exotel_call` socket event, `exotel.handler.make_a_call` | React | Pending |
| Call UI shell, default medium | `CallUI.vue`, `integrations.api.set_default_calling_medium` | React | Pending |
| Call log notes/tasks | `TaskPanel.vue`, `integrations.api.add_note_to_call_log` / `add_task_to_call_log` | React | Pending |
| Create lead from call log | `crm_call_log.create_lead_from_call_log` | React | Pending |
| Audio player for recordings | `Activities/AudioPlayer.vue` | React | Pending |

### Settings (modal, 25 pages)
| Feature | Existing implementation | Next.js implementation | Status |
|---|---|---|---|
| Profile, change password | `Settings/Profile/*`, `ChangePasswordModal`, `crm.api.user.change_password` | React | Pending |
| Preferences | `PreferencesSettings` | React | Pending |
| General, Brand, Defaults, Dashboard settings | `GeneralSettings`, `BrandSettings`, `DefaultsSettings`, `DashboardSettings` | React | Pending |
| Users, invite, roles | `Users.vue`, `InviteUserPage`, `AddExistingUserModal`, `crm.api.user.*`, `crm.api.invite_by_email` | React | Pending |
| Sales hierarchy | `Settings/Hierarchy/*` | React | Pending |
| Email accounts | `EmailAccountList/Add/Edit`, `@framework/ui/EmailAccounts` | React | Pending |
| Email templates | `Settings/EmailTemplate/*` | React | Pending |
| Workflow automations (visual builder, runs, trial run) | `Settings/WorkflowAutomations/*` (28 files), Vue Flow, `frappe.automation_engine.api.*` | `@xyflow/react`, same `Automation Flow` JSON | Pending |
| Assignment rules | `Settings/AssignmentRules/*`, `crm.api.assignment_rule.*` | React | Pending |
| SLA policies | `Settings/Sla/*` | React | Pending |
| Web forms builder | `Settings/Forms/*`, `crm.api.form.*` | React | Pending |
| Enrichment rules | `Settings/Enrichment/*` | React | Pending |
| App menu customisation | `Settings/AppMenu/*` | React | Pending |
| Telephony settings | `Settings/Telephony/*` | React | Pending |
| WhatsApp settings | `WhatsAppSettings.vue` | React | Pending |
| ERPNext settings + product sync | `ERPNextSettings.vue`, `erpnext_crm_settings.*` | React | Pending |
| Lead syncing (Facebook Lead Ads) | `Settings/LeadSyncing/*`, `lead_sync_source.*`, `facebook.*` | React | Pending |
| Insights dashboard list | `InsightsDashboardList.vue` | React | Pending |

### Data import
| Feature | Existing implementation | Next.js implementation | Status |
|---|---|---|---|
| Data import list | `DataImports.vue`, `DataImportsListView` | React | Pending |
| Data import wizard | `DataImport.vue` + `@framework/ui/DataImport` | React rebuild | Pending |
| Legacy data import | `LegacyDataImport.vue` | React | Pending |

### Not migrated (stays on Frappe)
| Feature | Existing implementation | Next.js implementation | Status |
|---|---|---|---|
| Login page | Frappe `/login` | Unchanged | N/A |
| Public web forms | `/crm-form/<route>` Jinja | Unchanged | N/A |
| ERPNext Desk scripts | `crm/public/js/*` via `doctype_js` | Unchanged | N/A |
| Backend APIs, jobs, scheduler, integrations | `crm/` | Unchanged | N/A |
