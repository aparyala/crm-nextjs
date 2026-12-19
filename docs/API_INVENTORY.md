# API Inventory

All backend methods the Vue frontend calls, grouped by area. The Next.js app must call
**the same methods with the same arguments**. No new backend endpoints should be needed
for parity, except one boot method (ADR-004).

How this list was made: a static search of `frontend/src` for `url:`, `method:` and
`call('…')` with a literal dotted method path, plus `doctype: '…'` for resource calls.
**Calls built from variables aren't caught**, so every module migration must re-check
its own Vue source. The count next to each method is how many call sites were found.

---

## 1. Response shapes to handle

Frappe doesn't use one response format everywhere. The client must handle all of these:

| Endpoint style | Success body | Error body |
|---|---|---|
| `/api/method/<path>` | `{ "message": <anything> }` | HTTP 4xx/5xx with `{ exc_type, exception, _server_messages, exc }` |
| `/api/resource/<Doctype>` (list) | `{ "data": [ … ] }` | same as above |
| `/api/resource/<Doctype>/<name>` | `{ "data": { … } }` | same as above |
| `/api/method/login` | `{ "message": "Logged In", "home_page": …, "full_name": … }` | 401 |
| `/api/method/upload_file` | `{ "message": <File doc> }` | same as above |

Error details:
- `_server_messages` is a **JSON string holding a list of JSON strings**. Each one is
  `{ message, title, indicator }`. Needs two `JSON.parse` steps.
- `exc_type` values the UI branches on: `DoesNotExistError`, `PermissionError`,
  `MandatoryError`, `ValidationError`, `CSRFTokenError`, `DuplicateEntryError`.
- frappe-ui turns these into `err.messages[]` and `err.exc_type`. `data/document.js`
  depends on that shape (e.g. parsing field names out of `MandatoryError` messages). The
  React client should produce a `FrappeError` with the same `messages` and `exc_type`, so
  logic ported from Vue keeps working.
- Some methods return a plain value (`get_unread_count` → number), some return dicts,
  some return `None`. Each method should get a typed wrapper with a Zod schema for the
  response.

---

## 2. Frappe core methods

| Method | Calls | Used for |
|---|---|---|
| `frappe.client.set_value` | 21 | Inline field edits, status changes, kanban moves |
| `frappe.client.delete` | 16 | Delete records, notes, tasks, views, rules |
| `frappe.client.insert` | 13 | Create notes, tasks, records from modals |
| `frappe.client.get` | 7 | Load single docs |
| `frappe.client.rename_doc` | 5 | Rename records |
| `frappe.client.get_value` | 5 | Fetch-from values, small lookups |
| `frappe.client.get_list` | 3 | Small lists |
| `frappe.client.save` | 1 | Save a full doc |
| `frappe.client.get_single_value` | 1 | Single DocType setting |
| `frappe.client.get_count` | 1 | Counts |
| `frappe.client.get_doc_permissions` | 1 | Per-doc permissions (`document.js`) |
| `frappe.desk.form.load.getdoctype` | 1 | DocType meta (`stores/meta.js`) |
| `frappe.desk.search.search_link` | 3 | Link field search |
| `frappe.desk.form.assign_to.add` / `add_multiple` / `remove_multiple` | 3/1/1 | Assignments |
| `frappe.desk.form.utils.update_comment` | 1 | Edit comment |
| `frappe.desk.like.toggle_like` | 1 | Likes |
| `frappe.core.doctype.communication.email.make` | 1 | Send email |
| `frappe.core.doctype.user.user.get_timezones` | 1 | Profile settings |
| `frappe.model.utils.user_settings.save` | 1 | User settings |
| `frappe.apps.get_apps` | 1 | App switcher |
| `frappe.integrations.frappe_providers.frappecloud_billing.current_site_info` | 2 | Frappe Cloud trial info |
| `login`, `logout` | 1/1 | `stores/session.js` (shorthand for `/api/method/login`) |
| `upload_file` (via `FileUploader` / `filesUploaderHandler.ts`) | — | File uploads, XHR with progress, sends `X-Frappe-CSRF-Token` |

### Framework features (live in Frappe, not in this repo)
| Method | Used for |
|---|---|
| `frappe.automation_engine.api.get_automation_capabilities` | Workflow builder: triggers, actions, events |
| `frappe.automation_engine.api.get_param_options` | Workflow builder parameter pickers |
| `frappe.automation_engine.api.trial_run` | Workflow trial run |
| `frappe.flow.api.is_enabled`, `session`, `list_sessions`, `entries`, `run`, `resume`, `abort`, `submit_feedback` | "Ask Flow" AI chat |

---

## 3. CRM methods

### Session, users, auth
| Method | Notes |
|---|---|
| `crm.api.session.get_users` | Loaded before every navigation, decides `isCrmUser()` |
| `crm.api.session.get_user_info` | |
| `crm.api.session.get_organizations` | |
| `crm.api.user.change_password`, `update_user_role`, `remove_crm_roles_from_user`, `add_existing_users` | Settings → Users / Profile |
| `crm.api.invite_by_email` | Invites |
| `crm.api.get_user_signature` | Email signature |
| `crm.api.trial_feedback.submit_trial_feedback` | |
| `crm.demo.api.clear_demo_data`, `discard_demo_data` | Demo data |

### Records and lists (`crm/api/doc.py`)
| Method | Notes |
|---|---|
| `crm.api.doc.get_data` | **The list endpoint.** List, kanban and group-by for all list pages. Has its own response shape (rows, columns, group-by options, kanban columns, counts). Needs a careful type |
| `crm.api.doc.get_fields`, `get_filterable_fields`, `get_group_by_fields`, `sort_options` | Filter/sort/column pickers |
| `crm.api.doc.get_quick_filters`, `update_quick_filters` | Quick filters |
| `crm.api.doc.get_assigned_users`, `remove_assignments` | Assignments |
| `crm.api.doc.get_linked_docs_of_document`, `remove_linked_doc_reference`, `delete_bulk_docs` | Delete flows |
| `crm.api.doc.add_seen` | Mark seen |
| `crm.api.views.get_views` | Saved views (`stores/views.js`) |
| `crm.fcrm.doctype.crm_view_settings.crm_view_settings.update`, `set_as_default`, `public`, `pin`, `delete` | View management |

### Layouts and forms
| Method | Notes |
|---|---|
| `crm.fcrm.doctype.crm_fields_layout.crm_fields_layout.get_fields_layout` | 14 call sites. Quick entry, data tab, modals |
| `crm.fcrm.doctype.crm_fields_layout.crm_fields_layout.get_sidepanel_sections` | 8 call sites |
| `crm.api.form.list_forms`, `get_form_config`, `get_form_fields`, `save_form`, `delete_form`, `set_published`, `get_hidden_seed`, `link_field_guest_access`, `grant_guest_link_access` | Web forms builder (Settings → Forms) |
| `CRM Form Script` (list resource) | Form Scripts engine (`data/script.js`) |

### Leads, deals, contacts, organizations, notes
| Method | Notes |
|---|---|
| `crm.fcrm.doctype.crm_lead.crm_lead.convert_to_deal` | Lead → deal |
| `crm.fcrm.doctype.crm_deal.crm_deal.create_deal` | |
| `crm.fcrm.doctype.crm_deal.crm_deal.add_contact`, `remove_contact`, `set_primary_contact` | Deal contacts |
| `crm.fcrm.doctype.crm_deal.api.get_deal_contacts` | |
| `crm.api.contact.create_new`, `set_as_primary`, `search_emails`, `get_linked_deals` | Contacts |
| `crm.fcrm.doctype.fcrm_note.fcrm_note.set_pinned` | Notes |
| `crm.domain_enrichment.api.enrich`, `get_status`, `get_enriched_fields` | Enrichment |

### Activities and communication
| Method | Notes |
|---|---|
| `crm.api.activities.get_activities` | Timeline. Has its own response shape (activities, calls, notes, tasks, attachments) |
| `crm.api.comment.add_comment` | |
| `crm.api.get_unsubscribed_emails` | |
| `crm.api.delete_attachment` | Methods: `DELETE`, `POST` |
| `crm.api.digest.has_outgoing_email_account` | |
| `crm.api.settings.create_email_account` | |
| `crm.api.whatsapp.is_whatsapp_enabled`, `is_whatsapp_installed`, `get_whatsapp_messages`, `create_whatsapp_message`, `send_whatsapp_template`, `react_on_whatsapp_message` | WhatsApp |
| `crm.api.notifications.get_notifications`, `get_unread_count`, `mark_as_read` | Notifications |

### Telephony
| Method | Notes |
|---|---|
| `crm.integrations.twilio.api.generate_access_token` | Twilio Device token |
| `crm.integrations.exotel.handler.make_a_call` | Exotel outbound |
| `crm.integrations.api.is_call_integration_enabled`, `set_default_calling_medium`, `get_contact_by_phone_number`, `add_note_to_call_log`, `add_task_to_call_log` | Shared call UI |
| `crm.fcrm.doctype.crm_call_log.crm_call_log.get_call_log`, `create_lead_from_call_log` | Call logs |

### Home, dashboard, command palette
| Method | Notes |
|---|---|
| `crm.api.home.get_layout`, `save_layout`, `reset_layout`, `get_default_layout`, `save_default_layout`, `reset_default_layout` | Home grid layout |
| `crm.api.home.get_widget`, `get_tab`, `get_brief`, `get_brief_count`, `set_brief_tab`, `set_brief_doctype` | Widgets and brief |
| `crm.api.home.set_landing_page`, `set_morning_digest` | Preferences |
| `crm.api.home.ask_flow`, `get_ask_flow` | Ask Flow entry points |
| `crm.api.dashboard.get_dashboard`, `get_chart`, `reset_to_default` | Dashboard page |
| `crm.api.dashboard.get_insights_dashboards`, `pick_insights_dashboard`, `customize_insights_dashboard`, `reset_insights_dashboard` | Insights dashboards |
| `crm.api.command_palette.search` | Command palette |

### Settings, integrations
| Method | Notes |
|---|---|
| `crm.api.assignment_rule.get_assignment_rules_list`, `duplicate_assignment_rule` | |
| `crm.fcrm.doctype.erpnext_crm_settings.erpnext_crm_settings.get_deal_quotations`, `can_view_quotations`, `get_product_sync_status` | ERPNext |

---

## 4. DocTypes accessed through resource calls

`createListResource` / `createDocumentResource` / `frappe.client.*` with a literal
doctype. Counts are call sites.

`CRM Deal` (16), `CRM Task` (15), `CRM Lead` (13), `Contact` (10), `FCRM Note` (9),
`CRM Organization` (9), `Automation Flow` (8), `Assignment Rule` (8),
`CRM Service Level Agreement` (6), `Address` (6), `User` (5), `Email Account` (5),
`CRM Enrichment Rule` (5), `CRM Call Log` (4), `File` (3), `FCRM Settings` (3),
`Email Template` (3), `Data Import` (3), `Automation Action` (3),
`Insights Dashboard v3` (2), `ERPNext CRM Settings` (2), `CRM Communication Status` (2),
and one each of `WhatsApp Templates`, `System Settings`, `Lead Sync Source`,
`Failed Lead Sync Log`, `Comment`, `CRM Telephony Agent`, `CRM Lead Status`,
`CRM Invitation`, `CRM Industry`, `CRM Holiday List`, `CRM Form Script`,
`CRM Enrichment Settings`, `CRM Dropdown Item`, `CRM Deal Status`, `CRM Dashboard`,
`CRM Availability Status`, `Background Task`.

---

## 5. Guest-accessible methods (security review list)

These use `allow_guest=True`. The new frontend doesn't change them, but they're listed
so the proxy setup doesn't accidentally expose them more widely than today:

- `crm/api/__init__.py`: `get_translations`, `accept_invitation`
- `crm/api/auth.py` (1), `crm/api/live_demo.py` (1), `crm/api/trial_feedback.py` (1)
- `crm/integrations/twilio/api.py` (4), `crm/integrations/exotel/handler.py` (1): telephony webhooks
- `crm/www/crm.py`: `get_context_for_dev` (refuses unless `developer_mode`)

---

## 6. Realtime events

See [MIGRATION_AUDIT.md §2.5](./MIGRATION_AUDIT.md#25-realtime). The server emits
these through `frappe.publish_realtime`: `crm_notification`, `crm_availability_statuses_updated`,
`crm_customer_created`, `crm_demo_data_ready`, `crm_product_sync_complete`,
`exotel_call`, and `whatsapp_message` (`crm/api/whatsapp.py`). `docinfo_update`,
`doc_update` and the `flow:*` events come from the Frappe framework.
`refetch_resource` isn't emitted anywhere in `crm/`. It's a Frappe/frappe-ui
convention, so check where it's actually sent from before relying on it.

### `refetch_resource` needs special handling
The backend sends a frappe-ui **cache key** and expects the matching resource to reload.
TanStack Query has no such keys by default. Fix: keep a registry that maps frappe-ui
cache keys (like `['Form Scripts', doctype, view]` or `assignees:<doctype>:<name>`) to
query keys, and call `invalidateQueries` on the match. Before building it, find every
place that sends `refetch_resource` (Frappe core and any installed apps), so every key
that can arrive gets mapped.
