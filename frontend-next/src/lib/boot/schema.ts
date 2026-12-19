import { z } from 'zod'

/**
 * Boot data from `crm.api.session.get_boot`: the same dict the Vue app gets as
 * `window.*` (crm/www/crm.py → get_boot). Keys the app reads are typed; anything
 * else Frappe adds later passes through untouched.
 */
export const bootSchema = z
  .object({
    frappe_version: z.string(),
    csrf_token: z.string(),
    site_name: z.string(),
    socketio_port: z.union([z.number(), z.string()]).nullish(),
    default_route: z.string().default('/crm'),
    read_only_mode: z.boolean().nullish(),
    setup_complete: z.number().nullish(),
    sysdefaults: z.record(z.string(), z.unknown()).default({}),
    is_demo_site: z.boolean().nullish(),
    demo_data_created: z.boolean().nullish(),
    is_fc_site: z.boolean().nullish(),
    needs_password_setup: z.boolean().nullish(),
    crm_setup_pending: z.boolean().nullish(),
    connector_return_pending: z.boolean().nullish(),
    has_automation_engine: z.boolean().nullish(),
    is_insights_installed: z.boolean().nullish(),
    cloud_settings: z.record(z.string(), z.unknown()).nullish(),
    translated_doctypes: z.array(z.string()).nullish(),
    translated_messages: z.record(z.string(), z.string()).nullish(),
    timezone: z
      .object({ system: z.string().nullish(), user: z.string().nullish() })
      .nullish(),
    state_options: z.record(z.string(), z.array(z.string())).nullish(),
  })
  .passthrough()

export type Boot = z.infer<typeof bootSchema>

/** What `crm.api.session.get_boot` returns. */
export const bootResponseSchema = z.union([
  z.object({ redirect: z.string() }),
  z.object({ not_permitted: z.literal(true), csrf_token: z.string() }),
  z.object({ boot: bootSchema }),
])

export type BootResponse = z.infer<typeof bootResponseSchema>
