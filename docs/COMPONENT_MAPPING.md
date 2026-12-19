# Component Mapping — Vue → React

How each part of the Vue app maps to the Next.js app. Library choices are proposals.
Each one has to be checked against the actual Vue usage when that module is migrated
(the brief says not to swap a working library just for the sake of it).

---

## 1. Libraries

| Vue-side | React-side | Reason / notes |
|---|---|---|
| Vue 3.5 | React 19 (whatever Next.js stable pins) | |
| Vue Router 4 | Next.js App Router | Same URLs under `basePath` (see route inventory) |
| Pinia | Zustand for UI state, TanStack Query for server data | Most Pinia stores hold server data and become queries (§3) |
| `frappe-ui` resources (`createResource`, `createListResource`, `createDocumentResource`, `call`) | Typed Frappe client + TanStack Query hooks | `useFrappeResource`, `useFrappeList`, `useFrappeDoc`, `useFrappeMutation` |
| `frappe-ui` components (Button, Dialog, Dropdown, Combobox, Tooltip, Popover, Badge, Switch, Avatar, TextInput, FormControl, Select, DatePicker, DateTimePicker, TabButtons, Spinner, LoadingIndicator, ErrorMessage) | shadcn/ui on Radix, styled with the app's own theme | Colours and radius live in `src/styles/theme.css` under shadcn's names (`background`, `primary`, `muted` ...). The look is ours, not frappe-ui's (ADR-017) |
| `frappe-ui` `toast` | sonner (shadcn's toast) | Wrap it as `toast.success/error/warning` with the same API, because Form Scripts call `toast` too |
| `frappe-ui/charts` | Recharts or ECharts (decide after looking at the 5 chart call sites) | Check what `frappe-ui/charts` is built on first. If it's ECharts, `echarts-for-react` keeps the chart config reusable |
| `frappe-ui/editor`, TipTap 3 | TipTap 3 (`@tiptap/react`) | Same extensions and HTML output, so stored content stays compatible |
| `frappe-ui/code-editor` | CodeMirror 6 (`@uiw/react-codemirror`) | Used for the Form Script editor |
| `frappe-ui/list` (`ItemListRow`) | Own list components + TanStack Table where useful | |
| `frappe-ui/experimental` (sprite icons, `IconPicker`) | lucide-react | `main.js` says view icons render from the Lucide sprite, so saved views probably store Lucide names. Check `CRM View Settings.icon` values before relying on it |
| `@headlessui/vue` | Radix (via shadcn) | |
| VueUse | Small custom hooks, or `usehooks-ts` | Only for the handful of VueUse functions actually used |
| Vue Flow (`@vue-flow/core`, background, controls) | `@xyflow/react` | Same authors, and similar node/edge data. The saved format is the `Automation Flow` doc, not Vue Flow's state (ADR-007) |
| vuedraggable, SortableJS | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) | Kanban, column settings, layout editors, condition builder handles |
| grid-layout-plus | react-grid-layout | Same `{x, y, w, h, i}` layout items, so the saved home layout JSON is compatible |
| Leaflet + leaflet-draw + leaflet.locatecontrol | react-leaflet + the same Leaflet plugins | `GeolocationControl.vue` |
| cropperjs 2 | `react-easy-crop` or cropperjs through a ref | `ImageUploader.vue`. Check which output format the backend expects |
| `@twilio/voice-sdk` | same | Wrapped in a client-only hook |
| socket.io-client | same | Single shared connection (ADR-006) |
| marked, DOMPurify, gemoji, mime, lodash | same | Framework-independent |
| dayjs (via frappe-ui) | dayjs | Keep the same timezone handling (`window.timezone` from boot) |
| vite-plugin-pwa | Serwist (`@serwist/next`) | ADR-011 |
| `@frappe/cloud-sdk` | same, if it's framework-independent. Check | Frappe Cloud integration |
| `@framework/ui/*` | **Rebuild in React** | See §2 |

---

## 2. `@framework/ui` components (not in this repo)

These are Vue components inside Frappe's own `ui` package. Each needs a React rebuild.
They aren't visible in this repo, so **before** starting each one, read its source in
a bench checkout (`apps/frappe/ui/src/components/...`).

| Component | Used by | What it does | Effort |
|---|---|---|---|
| `telemetry` | 52 call sites | Usage events | Small. Thin client, port as TS |
| `DataImport` | `DataImport.vue`, setup import | Full import wizard (upload, map, preview, run) | Large |
| `SetupFlow` | `Setup.vue`, `components/Setup/*` | Guided first-run setup | Medium |
| `ConditionBuilder` | Workflow automation conditions | Nested AND/OR condition editor | Medium |
| `EmailAccounts` (+ `services`) | Settings → Email → Accounts | Email account list/add/edit | Medium |
| `Onboarding` | Sidebar onboarding | Onboarding checklist | Small |
| `GroupBy` | List group-by | Group-by picker / rendering | Small |
| `island/Island.vue` | `InsightsDashboard.vue` | Mounts another app's Vue bundle inside the CRM | Open question (ADR-012) |

---

## 3. Stores

| Pinia store | Holds | React target |
|---|---|---|
| `session.js` | `user`, `isLoggedIn`, login/logout resources | Server-side session check + `useSession()` from the boot context. Login/logout as mutations |
| `users.js` | User list, `isCrmUser`, `getUser`, roles | `useUsers()` query (`crm.api.session.get_users`) + selectors |
| `meta.js` | DocType meta cache, `getFields`, formatters | `useMeta(doctype)` query (`getdoctype`), long `staleTime`. Formatters as pure functions |
| `views.js` | Saved views, standard views, default view | `useViews()` query |
| `statuses.js` | Lead/deal/communication statuses, colours | `useStatuses()` query + pure helpers |
| `notifications.js` | Notification list, unread count, panel open | Query for the data + Zustand for "panel open" |
| `organizations.js` | Organizations list | Query |
| `settings.js` | FCRM Settings | Query |
| `availability.ts` | User availability, realtime | Query + socket invalidation |
| `theme.js` | Light/dark | Zustand + `localStorage.theme` (same key) |
| `global.js` | `$dialog`, `$socket`, `makeCall` | Context providers: `DialogProvider`, `SocketProvider`, `TelephonyProvider` |

Rule: if it came from the server, it lives in TanStack Query only. Zustand holds UI state
only. Nothing gets copied from one to the other.

---

## 4. Composables

| Composable | React target |
|---|---|
| `useKeyboardShortcuts`, `useCommandPalette` | Hooks + `cmdk` |
| `useActiveTabManager` | Hook (hash-based tabs on Lead/Deal) |
| `useAttachments` | Hook around upload/delete mutations |
| `useBroadcast` | Hook around `BroadcastChannel` |
| `useUndoHistory`, `useUnsavedChangesWarning`, `useVisitedRecords`, `useTimelinePreferences` | Hooks (same localStorage keys) |
| `useContactFields`, `useInsightsDashboards` | Hooks over queries |
| `document.js` (`useDocument`) | `useFrappeDoc` + the Form Script engine (ADR-008) |
| `telephony.js`, `whatsapp.js`, `erpnext.js`, `frappecloud.js`, `cloudSettings.js` | Feature hooks under `features/<name>/hooks` |
| `settings.js`, `modals.js`, `doctypeModal.js` | Zustand UI stores (which settings page / modal is open) |
| `homeLayout.js`, `homeWidget.js`, `briefFilter.js` | Home feature hooks |
| `onboarding.js`, `sidebarNotices.js`, `trialCard.js`, `demoData.js`, `leadImport.js`, `followUp.js`, `emailSubject.js`, `noteView.ts`, `appMenu.js` | Feature hooks |

---

## 5. Pure utilities (port first, keep the tests)

These are framework-independent and covered by the 53 Vitest files. Port them to TS
**with their tests unchanged** as the first piece of real code. It's the cheapest way to
lock in business rules.

`utils/fieldTransforms.js`, `utils/expressions.js`, `utils/scriptHelpers.js`,
`utils/fetchFrom.js`, `utils/view.js`, `utils/landingPage.js`, `utils/numberFormat.js`,
`utils/activityHash.js`, `utils/activitiesTab.js`, `utils/brief.js`, `utils/callLog.js`,
`utils/dashboard.ts`, `utils/dashboardCharts.ts`, `utils/dataImport.ts`,
`utils/notifications.ts`, `utils/emailColors.js`, `utils/markedText.js`,
`utils/recentRecords.js`, `utils/model.js`, `utils/task.js`, `utils/home.js`,
`utils/navigation.js`, and the pure `workflow*.js` files in
`Settings/WorkflowAutomations/` (`workflowGraph`, `workflowConditions`, `workflowEdges`,
`workflowValidation`, `workflowParams`, `workflowSteps`, `workflowTriggers`,
`workflowBlocks`, `workflowCapabilities`).

Some files in `utils/` touch Vue or the DOM (`dialogs.jsx`, `renderFieldLayoutDialog.js`,
`scriptToast.js`, `spriteIcon.js`, `index.js` in places). Split the pure parts out when
porting.

---

## 6. Component areas

| Vue area | Files | React target (`src/`) | Notes |
|---|---|---|---|
| `Layouts/` | 9 | `components/layout/` | `DesktopLayout`, `MobileLayout`, `AppSidebar`, `AppHeader`, `UserMenu`, `SettingsLayoutBase` |
| `pages/` | 24 | `app/(crm)/**/page.tsx` + `features/*/` | Page files stay thin. Logic goes into `features/` |
| `ListViews/`, `Kanban/`, `ViewControls`, `Filter`, `SortBy`, `GroupBy`, `ColumnSettings`, `QuickFilterField`, `ListBulkActions`, `GroupSummaryTable` | ~20 | `features/views/` | Shared by every list page. Build once, early |
| `FieldLayout/`, `Controls/`, `SidePanelLayout*`, `FieldLayoutEditor`, `CollapsibleSection` | ~25 | `features/forms/` | The form engine. Biggest shared piece |
| `Modals/` | 27 | Next to the feature that owns each one; `GlobalModals` → `components/shared/GlobalModals` | |
| `Activities/` | 17 | `features/activities/` | |
| `Telephony/` | 4 | `features/telephony/` | Client-only (`'use client'`, dynamic import with `ssr: false` for the SDK) |
| `Settings/` | 111 | `features/settings/<page>/` | 25 pages, each mostly self-contained. Good to split across people |
| `Settings/WorkflowAutomations/` | 28 | `features/automation/` | `@xyflow/react` |
| `Home/`, `Home/Widgets/` | 25 | `features/home/` | react-grid-layout |
| `Dashboard/` | 5 | `features/dashboard/` | |
| `CommandPalette/`, `FlowChat/` | 17 | `features/command-palette/`, `features/ask-flow/` | |
| `Setup/`, `Stepper/` | 24 | `features/setup/` | Needs `SetupFlow` rebuilt first |
| `FilesUploader/`, `AttachmentItem` | 4 | `components/shared/uploader/` | |
| `editor/`, `EmailEditor`, `CommentBox`, `RichTextField`, `CommunicationArea`, `MentionHoverCard` | ~7 | `components/editor/` | TipTap |
| `Icons/` | 109 | `components/icons/` | Mostly SVG Vue components. Convert with a script (SVGR) and replace with Lucide where one exists |
| `Notifications*` | 4 | `features/notifications/` | |
| `frappe-ui/` (local overrides: `Autocomplete`, `Popover`) | 2 | `components/ui/` | |
