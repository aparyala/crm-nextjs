/**
 * Document helpers over `frappe.client.*`, the same methods the Vue app uses
 * (see docs/API_INVENTORY.md §2). Frappe checks permissions on every one of them.
 */

import type { FrappeClient } from './client'
import type { FrappeDoc, FrappeFilters } from './types'

export interface GetListParams {
  fields?: string[]
  filters?: FrappeFilters
  orFilters?: FrappeFilters
  orderBy?: string
  start?: number
  pageLength?: number
  parent?: string
}

export function createResourceHelpers(client: FrappeClient) {
  const { call } = client

  return {
    getDoc<T extends FrappeDoc = FrappeDoc>(doctype: string, name: string, signal?: AbortSignal) {
      return call<T>('frappe.client.get', { doctype, name }, { httpMethod: 'GET', signal })
    },

    getList<T = FrappeDoc>(doctype: string, params: GetListParams = {}, signal?: AbortSignal) {
      return call<T[]>(
        'frappe.client.get_list',
        {
          doctype,
          fields: params.fields ?? ['name'],
          filters: params.filters,
          or_filters: params.orFilters,
          order_by: params.orderBy,
          limit_start: params.start ?? 0,
          limit_page_length: params.pageLength ?? 20,
          parent: params.parent,
        },
        { httpMethod: 'GET', signal },
      )
    },

    getCount(doctype: string, filters?: FrappeFilters, signal?: AbortSignal) {
      return call<number>('frappe.client.get_count', { doctype, filters }, { httpMethod: 'GET', signal })
    },

    getValue<T = Record<string, unknown>>(
      doctype: string,
      filters: string | FrappeFilters,
      fieldname: string | string[],
      signal?: AbortSignal,
    ) {
      return call<T>('frappe.client.get_value', { doctype, filters, fieldname }, { httpMethod: 'GET', signal })
    },

    insert<T extends FrappeDoc = FrappeDoc>(doc: Record<string, unknown> & { doctype: string }) {
      return call<T>('frappe.client.insert', { doc })
    },

    setValue<T extends FrappeDoc = FrappeDoc>(
      doctype: string,
      name: string,
      fieldname: string | Record<string, unknown>,
      value?: unknown,
    ) {
      return call<T>('frappe.client.set_value', { doctype, name, fieldname, value })
    },

    deleteDoc(doctype: string, name: string) {
      return call<void>('frappe.client.delete', { doctype, name })
    },

    renameDoc(doctype: string, oldName: string, newName: string, merge = false) {
      return call<string>('frappe.client.rename_doc', {
        doctype,
        old_name: oldName,
        new_name: newName,
        merge,
      })
    },
  }
}
