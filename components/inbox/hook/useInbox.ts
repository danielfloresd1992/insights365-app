import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { isAxiosError } from 'axios'
import {
  getInbox,
  getUnreadCount,
  INBOX_TYPES,
  markInboxAllRead,
  markInboxRead,
  type InboxNotification,
} from '@/ajax/inbox.ajax'
import { socket } from '@/libs/socket'

/*  LA BANDEJA DE AVISOS EN VIVO (React Native)
 *
 *  Adaptación de src/components/Inbox/hook/useInbox.ts de insights365:
 *  - Lee `/notifications?channel=insights` y `/notifications/unread-count?channel=insights`.
 *  - Filtra estrictamente `INBOX_TYPES` (`novelty.alert` y `report.completed`).
 *  - Se une a la sala del usuario (`join-user`) para recibir `insights:notification` al instante por socket.
 *  - Sondea cada 30 s mientras la app está al frente y refresca al volver desde segundo plano o con pull-to-refresh.
 */

const POLL_MS = 30_000
const SOCKET_EVENT = 'insights:notification'

export type InboxStatus = 'loading' | 'ready' | 'failed'

export function useInbox(userId: string, onUnauthorized: () => void) {
  const [items, setItems] = useState<InboxNotification[]>([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [status, setStatus] = useState<InboxStatus>('loading')
  const [refreshing, setRefreshing] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const unauthorizedRef = useRef(onUnauthorized)
  const loadedOnceRef = useRef(false)

  useEffect(() => {
    unauthorizedRef.current = onUnauthorized
  }, [onUnauthorized])

  const loadData = useCallback((isManualRefresh = false) => {
    if (!userId) return Promise.resolve()
    if (isManualRefresh) setRefreshing(true)
    return Promise.all([getInbox(), getUnreadCount()])
      .then(([list, unread]) => {
        const filtered = list.filter(item => INBOX_TYPES.includes(item.type ?? ''))
        loadedOnceRef.current = true
        setItems(filtered)
        setUnreadCount(filtered.length === list.length ? unread : filtered.filter(item => !item.read).length)
        setStatus('ready')
      })
      .catch(error => {
        if (isAxiosError(error) && error.response?.status === 401) {
          unauthorizedRef.current()
        } else if (!loadedOnceRef.current) {
          setStatus('failed')
        }
      })
      .finally(() => {
        if (isManualRefresh) setRefreshing(false)
      })
  }, [userId])

  useEffect(() => {
    if (!userId) return
    loadedOnceRef.current = false
    let alive = true

    const safeFetch = () => {
      if (!alive) return
      void loadData(false)
    }
    const join = () => socket.emit('join-user', { userId })

    safeFetch()
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') safeFetch()
    }, POLL_MS)
    const appSub = AppState.addEventListener('change', nextState => {
      if (nextState === 'active') safeFetch()
    })

    socket.on(SOCKET_EVENT, safeFetch)
    socket.on('connect', join)
    if (socket.connected) join()
    else socket.connect()

    return () => {
      alive = false
      clearInterval(timer)
      appSub.remove()
      socket.off(SOCKET_EVENT, safeFetch)
      socket.off('connect', join)
      socket.emit('leave-user', { userId })
    }
  }, [userId, attempt, loadData])

  const markRead = useCallback(
    (id: string) => {
      const target = items.find(item => item._id === id)
      if (!target || target.read) return
      setItems(current => current.map(item => (item._id === id ? { ...item, read: true } : item)))
      setUnreadCount(count => Math.max(0, count - 1))
      markInboxRead(id).catch(() => {})
    },
    [items],
  )

  const markAllRead = useCallback(() => {
    setItems(current => current.map(item => (item.read ? item : { ...item, read: true })))
    setUnreadCount(0)
    markInboxAllRead().catch(() => {})
  }, [])

  const retry = useCallback(() => {
    setStatus('loading')
    setAttempt(value => value + 1)
  }, [])

  const refresh = useCallback(() => {
    void loadData(true)
  }, [loadData])

  return { items, status, unreadCount, refreshing, refresh, markRead, markAllRead, retry }
}
