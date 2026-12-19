'use client'

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { io, type Socket } from 'socket.io-client'
import { useBoot } from '@/lib/boot/boot-provider'
import { SocketEventBus } from './event-bus'
import { handleRefetchResource } from './refetch-registry'
import { socketUrl } from './url'

const SocketContext = createContext<SocketEventBus | null>(null)

/**
 * One socket.io connection to Frappe's realtime server for the whole app (ADR-006).
 * Same reconnect settings as the Vue app: retry for good, with growing random gaps,
 * so open tabs don't all reconnect at the same moment while the server is slow.
 */
export function SocketProvider({ children }: { children: ReactNode }) {
  const boot = useBoot()
  const queryClient = useQueryClient()
  const [bus, setBus] = useState<SocketEventBus | null>(null)

  useEffect(() => {
    const socket: Socket = io(socketUrl(window.location, boot.site_name, boot.socketio_port), {
      withCredentials: true,
      reconnectionDelay: 2000,
      reconnectionDelayMax: 30000,
      randomizationFactor: 0.5,
    })
    const eventBus = new SocketEventBus(socket)

    const offRefetch = eventBus.on('refetch_resource', (data) => handleRefetchResource(queryClient, data))
    const onReconnect = () => eventBus.resubscribeDocs()
    socket.io.on('reconnect', onReconnect)
    // Hand the bus to components once the socket is up. Same object on every
    // reconnect, so later connects don't re-render anything.
    const onConnect = () => setBus(eventBus)
    socket.on('connect', onConnect)

    return () => {
      offRefetch()
      socket.off('connect', onConnect)
      socket.io.off('reconnect', onReconnect)
      socket.disconnect()
      setBus(null)
    }
  }, [boot.site_name, boot.socketio_port, queryClient])

  return <SocketContext.Provider value={bus}>{children}</SocketContext.Provider>
}

/** The shared event bus, or null until the socket first connects. */
export function useSocket() {
  return useContext(SocketContext)
}

/**
 * Run `handler` for every `event` while the component is mounted. The latest handler
 * is always used, so callers don't need to memoise it.
 */
export function useSocketEvent<T = unknown>(event: string, handler: (data: T) => void) {
  const bus = useSocket()
  const handlerRef = useRef(handler)
  useEffect(() => {
    handlerRef.current = handler
  })

  useEffect(() => {
    if (!bus) return
    return bus.on(event, (data) => handlerRef.current(data as T))
  }, [bus, event])
}

/** Live updates for one document while the component is mounted. */
export function useDocSubscription(doctype: string | null | undefined, name: string | null | undefined) {
  const bus = useSocket()
  useEffect(() => {
    if (!bus || !doctype || !name) return
    return bus.subscribeDoc(doctype, name)
  }, [bus, doctype, name])
}
