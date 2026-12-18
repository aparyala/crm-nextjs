import { describe, expect, it } from 'vitest'
import { buildUploadForm } from '@/lib/frappe/uploads'
import { initials, normalizeUser, normalizeUsers, stubUser } from '@/features/users/users'

describe('buildUploadForm', () => {
  it('sends the same fields as the Vue uploader', () => {
    const file = new File(['hello'], 'note.txt', { type: 'text/plain' })
    const form = buildUploadForm({
      file,
      isPrivate: true,
      doctype: 'CRM Lead',
      docname: 'L-1',
      fieldname: 'image',
    })
    expect((form.get('file') as File).name).toBe('note.txt')
    expect(form.get('is_private')).toBe('1')
    expect(form.get('folder')).toBe('Home')
    expect(form.get('doctype')).toBe('CRM Lead')
    expect(form.get('docname')).toBe('L-1')
    expect(form.get('fieldname')).toBe('image')
    expect(form.has('file_url')).toBe(false)
  })

  it('defaults to a public upload by URL', () => {
    const form = buildUploadForm({ fileUrl: 'https://example.com/a.png' })
    expect(form.get('is_private')).toBe('0')
    expect(form.get('file_url')).toBe('https://example.com/a.png')
    expect(form.has('file')).toBe(false)
  })
})

describe('user helpers', () => {
  it('fills name, email and full_name like the Vue store', () => {
    expect(normalizeUser({ email: 'a@x.com', full_name: '  ' })).toMatchObject({
      name: 'a@x.com',
      email: 'a@x.com',
      full_name: 'a@x.com',
    })
    expect(normalizeUser({ name: 'b@x.com', full_name: 'Bea' })).toMatchObject({
      email: 'b@x.com',
      full_name: 'Bea',
    })
  })

  it('drops empty entries', () => {
    expect(normalizeUsers([null, { name: 'a' }, undefined])).toHaveLength(1)
    expect(normalizeUsers(null)).toEqual([])
  })

  it('makes a stand-in for unknown users', () => {
    expect(stubUser('sam@x.com')).toMatchObject({ name: 'sam@x.com', full_name: 'sam' })
  })

  it('builds initials', () => {
    expect(initials('Jane Ann Doe')).toBe('JD')
    expect(initials('jane')).toBe('J')
    expect(initials('  ')).toBe('?')
  })
})
