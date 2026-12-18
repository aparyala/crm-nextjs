/**
 * Field meta → UI-ready field, ported from frontend/src/utils/fieldTransforms.js with
 * the same behaviour (its Vue tests run against this file too: tests/unit/fields/).
 */

import { translate as __ } from '@/lib/i18n/translate'
import { evaluateExpression, type DependsOn, type Doc } from './expressions'

export interface SelectOption {
  label: string
  value: string
}

export interface FieldMeta {
  fieldname: string
  fieldtype?: string
  label?: string
  options?: string | SelectOption[] | string[] | null
  reqd?: number | boolean
  hidden?: number | boolean
  parent?: string
  mandatory_depends_on?: DependsOn
  is_tree?: unknown
  placeholder?: string
  [key: string]: unknown
}

type Overrides = Record<string, Partial<FieldMeta>>

/** link_filters can be a JSON string or already an object. Null if unreadable. */
export function parseLinkFilters(linkFilters: unknown): unknown {
  if (!linkFilters) return null
  if (typeof linkFilters === 'object') return linkFilters
  if (typeof linkFilters !== 'string') return null
  try {
    return JSON.parse(linkFilters)
  } catch {
    return null
  }
}

/**
 * A new, UI-ready field. Never changes the input. In order: clone, permission-level
 * overrides from the server, Form Script overrides, Select options string → list,
 * Link to User → User field.
 */
export function processField(
  rawField: FieldMeta | null | undefined,
  options: { permOverrides?: Overrides; propertyOverrides?: Overrides } = {},
): FieldMeta | null {
  if (!rawField) return null

  const { permOverrides = {}, propertyOverrides = {} } = options
  const field: FieldMeta = { ...rawField }

  const perm = permOverrides[field.fieldname]
  if (perm) Object.assign(field, perm)

  const scriptOverride = propertyOverrides[field.fieldname]
  if (scriptOverride) Object.assign(field, scriptOverride)

  if (field.fieldtype === 'Select' && typeof field.options === 'string') {
    const list: SelectOption[] = field.options.split('\n').map((option) => ({
      label: __(option),
      value: option,
    }))
    if (list[0]?.value !== '' && field.reqd !== 1) list.unshift({ label: '', value: '' })
    field.options = list
  }

  if (field.fieldtype === 'Link' && field.options === 'User') field.fieldtype = 'User'

  return field
}

/**
 * Address `state` as a country-driven Autocomplete when boot has a state list for the
 * address's country (regional apps such as India Compliance). Unchanged otherwise.
 */
export function applyStateFieldOptions(
  field: FieldMeta | null | undefined,
  doc: Doc | null | undefined,
  doctype: string,
  stateOptionsByCountry?: Record<string, string[]> | null,
): FieldMeta | null | undefined {
  if (!field || doctype !== 'Address' || field.fieldname !== 'state') return field

  const country = typeof doc?.country === 'string' ? doc.country : undefined
  const states = country ? stateOptionsByCountry?.[country] : undefined
  if (!states?.length) {
    const hasRegionalStateData = stateOptionsByCountry && Object.keys(stateOptionsByCountry).length > 0
    if (hasRegionalStateData && !doc?.country) {
      return { ...field, placeholder: __('Select Country to see state options') }
    }
    return field
  }

  // Keep an out-of-list value visible (the Combobox labels by matching options).
  const current = typeof doc?.state === 'string' ? doc.state : undefined
  const options = current && !states.includes(current) ? [current, ...states] : states
  return { ...field, fieldtype: 'Autocomplete', options }
}

/** Labels of mandatory fields with no value. Form Script `reqd` / `hidden` win. */
export function findMissingMandatory(
  fields: FieldMeta[] | null | undefined,
  doc: Doc | null | undefined,
  options: { propertyOverrides?: Overrides; doctypesMeta?: Record<string, { istable?: unknown }> } = {},
): string[] {
  if (!fields || fields.length === 0) return []
  if (!doc) return []

  const { propertyOverrides = {}, doctypesMeta = {} } = options
  const missing: string[] = []

  for (const df of fields) {
    const overrides = propertyOverrides[df.fieldname] || {}

    const isHidden = overrides.hidden !== undefined ? overrides.hidden : df.hidden
    if (isHidden) continue

    let isRequired: unknown
    if (overrides.reqd !== undefined) {
      isRequired = overrides.reqd
    } else if (df.reqd) {
      isRequired = true
    } else {
      const parent = (df.parent && doctypesMeta[df.parent]) || null
      isRequired = evaluateExpression(df.mandatory_depends_on, doc, parent)
    }
    if (!isRequired) continue

    const value = doc[df.fieldname]
    if (
      value === undefined ||
      value === null ||
      (typeof value === 'string' && value.trim() === '') ||
      (Array.isArray(value) && value.length === 0)
    ) {
      missing.push(df.label || df.fieldname)
    }
  }

  return missing
}

/** Can this filter field use `descendants of (inclusive)`? Only a Link to a tree. */
export function supportsTreeFilter(field: Partial<FieldMeta> | null | undefined): boolean {
  return field?.fieldtype === 'Link' && Boolean(field.is_tree)
}
