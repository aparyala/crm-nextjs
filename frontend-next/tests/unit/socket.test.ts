import { describe, expect, it, vi } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { SocketEventBus, type SocketLike } from '@/lib/socket/event-bus'
import {
  clearCacheKeyRegistry,
  handleRefetchResource,
  registerCacheKey,
} from '@/lib/socket/refetch-registry'
import { socketUrl } from '@/lib/socket/url'

function fakeSocket() {
  const listeners = new Map<string, Set<(data: unknown) => void>>()
  const socket: SocketLike & { fire: (event: string, data?: unknown) => void } = {
    on: vi.fn((event: string, handler: (data: unknown) => void) => {
      if (!listeners.has(event)) listeners.set(event, new Set())
      listeners.get(event)!.add(handler)
    }),
    off: vi.fn((event: string, handler: (data: unknown) => void) => {
      listeners.get(event)?.delete(handler)
    }),
    emit: vi.fn(),
    fire(event, data) {
      for (const h of listeners.get(event) ?? []) h(data)
    },
  }
  return socket
}

describe('socketUrl', () => {
  it('uses the same origin over https behind the proxy', () => {
    expect(socketUrl({ hostname: 'crm.example.com', port: '' }, 'crm.example.com', 9000)).toBe(
      'https://crm.example.com/crm.example.com',
    )
  })

  it('uses the socketio port in development', () => {
    expect(socketUrl({ hostname: 'localhost', port: '3000' }, 'crm.localhost', 9001)).toBe(
      'http://localhost:9001/crm.localhost',
    )
    expect(socketUrl({ hostname: 'localhost', port: '3000' }, 'crm.localhost')).toBe(
      'http://localhost:9000/crm.localhost',
    )
  })
})

describe('SocketEventBus', () => {
  it('adds one socket listener per event, however many subscribers', () => {
    const socket = fakeSocket()
    const bus = new SocketEventBus(socket)
    const a = vi.fn()
    const b = vi.fn()

    const offA = bus.on('crm_notification', a)
    const offB = bus.on('crm_notification', b)
    expect(socket.on).toHaveBeenCalledTimes(1)

    socket.fire('crm_notification', { x: 1 })
    expect(a).toHaveBeenCalledWith({ x: 1 })
    expect(b).toHaveBeenCalledWith({ x: 1 })

    offA()
    expect(socket.off).not.toHaveBeenCalled()
    offB()
    expect(socket.off).toHaveBeenCalledTimes(1)
    expect(bus.listenerCount('crm_notification')).toBe(0)
  })

  it('keeps going when one handler throws', () => {
    const socket = fakeSocket()
    const bus = new SocketEventBus(socket)
    const after = vi.fn()
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})

    bus.on('e', () => {
      throw new Error('bad handler')
    })
    bus.on('e', after)
    socket.fire('e', 1)

    expect(after).toHaveBeenCalledWith(1)
    spy.mockRestore()
  })

  it('reference-counts doc subscriptions and resubscribes after a reconnect', () => {
    const socket = fakeSocket()
    const bus = new SocketEventBus(socket)

    const release1 = bus.subscribeDoc('CRM Lead', 'L-1')
    const release2 = bus.subscribeDoc('CRM Lead', 'L-1')
    expect(socket.emit).toHaveBeenCalledTimes(1)
    expect(socket.emit).toHaveBeenCalledWith('doc_subscribe', 'CRM Lead', 'L-1')

    bus.resubscribeDocs()
    expect(socket.emit).toHaveBeenCalledTimes(2)

    release1()
    release1() // a second call does nothing
    expect(socket.emit).toHaveBeenCalledTimes(2)
    release2()
    expect(socket.emit).toHaveBeenLastCalledWith('doc_unsubscribe', 'CRM Lead', 'L-1')
  })
})

describe('refetch_resource registry', () => {
  it('invalidates the query registered for a frappe-ui cache key', () => {
    clearCacheKeyRegistry()
    const queryClient = new QueryClient()
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries')
    registerCacheKey(['crm-users'], ['frappe', 'method', 'crm.api.session.get_users'])

    expect(handleRefetchResource(queryClient, { cache_key: ['crm-users'] })).toBe(true)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['frappe', 'method', 'crm.api.session.get_users'] })
  })

  it('ignores unknown keys and malformed events', () => {
    clearCacheKeyRegistry()
    const queryClient = new QueryClient()
    expect(handleRefetchResource(queryClient, { cache_key: 'nope' })).toBe(false)
    expect(handleRefetchResource(queryClient, null)).toBe(false)
    expect(handleRefetchResource(queryClient, 'x')).toBe(false)
  })
})
