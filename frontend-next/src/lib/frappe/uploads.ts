'use client'

/**
 * File uploads to Frappe's `upload_file`, the same request the Vue app's
 * FilesUploadHandler sends. Uses XHR because fetch can't report upload progress.
 * Private files stay private: Frappe stores them under /private/files and checks
 * access on every download.
 */

import { getCsrfToken } from './browser-client'
import { FrappeError, FrappeNetworkError, parseFrappeError } from './errors'
import type { FrappeDoc } from './types'

export interface UploadOptions {
  file?: File
  /** Upload by URL instead of a file. */
  fileUrl?: string
  isPrivate?: boolean
  folder?: string
  doctype?: string
  docname?: string
  fieldname?: string
  type?: string
  onProgress?: (progress: { uploaded: number; total: number }) => void
  signal?: AbortSignal
}

export interface UploadedFile extends FrappeDoc {
  file_url: string
  file_name: string
  is_private: 0 | 1
}

export function buildUploadForm(options: UploadOptions): FormData {
  const form = new FormData()
  if (options.file) form.append('file', options.file, options.file.name)
  form.append('is_private', options.isPrivate ? '1' : '0')
  form.append('folder', options.folder || 'Home')
  if (options.fileUrl) form.append('file_url', options.fileUrl)
  if (options.doctype) form.append('doctype', options.doctype)
  if (options.docname) form.append('docname', options.docname)
  if (options.fieldname) form.append('fieldname', options.fieldname)
  if (options.type) form.append('type', options.type)
  return form
}

export function uploadFile(options: UploadOptions): Promise<UploadedFile> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()

    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) options.onProgress?.({ uploaded: e.loaded, total: e.total })
    })
    xhr.addEventListener('error', () => reject(new FrappeNetworkError('File upload failed')))
    xhr.addEventListener('abort', () => reject(new DOMException('Upload aborted', 'AbortError')))
    xhr.addEventListener('load', () => {
      let body: unknown = xhr.responseText
      try {
        body = JSON.parse(xhr.responseText)
      } catch {
        // keep the raw text
      }

      if (xhr.status >= 200 && xhr.status < 300) {
        resolve((body as { message: UploadedFile }).message)
      } else if (xhr.status === 413) {
        reject(
          new FrappeError({
            status: 413,
            messages: [__('Size exceeds the maximum allowed file size.')],
          }),
        )
      } else {
        reject(parseFrappeError(xhr.status, body))
      }
    })

    options.signal?.addEventListener('abort', () => xhr.abort(), { once: true })

    xhr.open('POST', '/api/method/upload_file', true)
    xhr.withCredentials = true
    xhr.setRequestHeader('Accept', 'application/json')
    const csrf = getCsrfToken()
    if (csrf) xhr.setRequestHeader('X-Frappe-CSRF-Token', csrf)
    xhr.send(buildUploadForm(options))
  })
}
