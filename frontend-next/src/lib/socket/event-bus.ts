/**
 * One socket listener per event, shared by every subscriber.
 *
 * Components mount and unmount all the time. If each one called `socket.on()`
 * directly, a missed `off()` would leave duplicate listeners behind and the same
 * realtime event would be handled twice. Here the socket gets exactly one listener
 * per event name, added with the first subscriber and removed with the last.
 * Doc subscriptions (`doc_subscribe`) are reference-counted the same way.
 */

type Handler = (data: unknown) => void

export interface SocketLike {
  on(event: string, handler: Handler): unknown
  off(event: string, handler: Handler): unknown
  emit(event: string, ...args: unknown[]): unknown
}

export class SocketEventBus {
  private handlers = new Map<string, Set<Handler>>()
  private dispatchers = new Map<string, Handler>()
  private docSubscriptions = new Map<string, number>()

  constructor(private readonly socket: SocketLike) {}

  /** Subscribe to an event. Returns an unsubscribe function. */
  on(event: string, handler: Handler): () => void {
    let set = this.handlers.get(event)
    if (!set) {
      set = new Set()
      this.handlers.set(event, set)
      const dispatch: Handler = (data) => {
        for (const h of [...(this.handlers.get(event) ?? [])]) {
          try {
            h(data)
          } catch (error) {
            console.error(`Error in "${event}" handler`, error)
          }
        }
      }
      this.dispatchers.set(event, dispatch)
      this.socket.on(event, dispatch)
    }
    set.add(handler)

    return () => {
      const current = this.handlers.get(event)
      if (!current) return
      current.delete(handler)
      if (current.size === 0) {
        this.handlers.delete(event)
        const dispatch = this.dispatchers.get(event)
        if (dispatch) this.socket.off(event, dispatch)
        this.dispatchers.delete(event)
      }
    }
  }

  /** Listen for live updates on one document. Returns an unsubscribe function. */
  subscribeDoc(doctype: string, name: string): () => void {
    const key = JSON.stringify([doctype, name])
    const count = this.docSubscriptions.get(key) ?? 0
    if (count === 0) this.socket.emit('doc_subscribe', doctype, name)
    this.docSubscriptions.set(key, count + 1)

    let released = false
    return () => {
      if (released) return
      released = true
      const remaining = (this.docSubscriptions.get(key) ?? 1) - 1
      if (remaining <= 0) {
        this.docSubscriptions.delete(key)
        this.socket.emit('doc_unsubscribe', doctype, name)
      } else {
        this.docSubscriptions.set(key, remaining)
      }
    }
  }

  /** After a reconnect the server has forgotten our doc subscriptions; send them again. */
  resubscribeDocs() {
    for (const key of this.docSubscriptions.keys()) {
      const [doctype, name] = JSON.parse(key) as [string, string]
      this.socket.emit('doc_subscribe', doctype, name)
    }
  }

  listenerCount(event: string): number {
    return this.handlers.get(event)?.size ?? 0
  }
}
