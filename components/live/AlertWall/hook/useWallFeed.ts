import { useCallback, useEffect, useRef, useState } from 'react'
import { AppState } from 'react-native'
import { isAxiosError } from 'axios'
import { getWallNovelties, type Novelty, type NoveltyPage } from '@/ajax/novelty.ajax'

/*  LAS ALERTAS DEL MURO EN VIVO
 *
 *  Adaptación de src/components/AlertWall/hook/useWallFeed.ts de insights365 para React Native.
 *  - Pide de 30 en 30 con cursor (`next`).
 *  - Cada 30 s, mientras la app esté al frente (AppState === 'active'), vuelve a pedir la primera página y suma arriba
 *    las nuevas; si llegó más de una página entera, reemplaza para no dejar huecos.
 *  - Permite refrescar tirando hacia abajo (`refresh`) y cargar alertas antiguas al llegar al final (`loadMore`).
 *  - Un 401 cierra la sesión avisando con `onUnauthorized`.
 */

export const POLL_MS = 30_000

type FeedState = {
  token: string | null
  items: Novelty[]
  next: string | null
  hasMore: boolean
  failed: boolean
}

const EMPTY: FeedState = { token: null, items: [], next: null, hasMore: false, failed: false }

const newestFirst = (first: Novelty, second: Novelty) => (first._id < second._id ? 1 : first._id > second._id ? -1 : 0)

const isUnauthorized = (error: unknown) => isAxiosError(error) && error.response?.status === 401

const fromPage = (token: string, page: NoveltyPage): FeedState => ({
  token,
  items: page.novelties,
  next: page.next,
  hasMore: page.hasMore,
  failed: false,
})

function withTopPage(current: FeedState, page: NoveltyPage): FeedState {
  const known = new Set(current.items.map(item => item._id))
  const fresh = page.novelties.filter(item => !known.has(item._id))
  if (fresh.length === 0) return current
  if (page.hasMore && fresh.length === page.novelties.length) {
    return { ...current, items: page.novelties, next: page.next, hasMore: page.hasMore }
  }
  return { ...current, items: [...fresh, ...current.items].sort(newestFirst) }
}

export function useWallFeed(establishmentIds: string[] | null, onUnauthorized: () => void) {
  const key = establishmentIds && establishmentIds.length > 0 ? [...establishmentIds].sort().join(',') : null
  const [attempt, setAttempt] = useState(0)
  const token = key ? `${key}#${attempt}` : null
  const [feed, setFeed] = useState<FeedState>(EMPTY)
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreFailed, setMoreFailed] = useState(false)
  const [refreshing, setRefreshing] = useState(false)
  const unauthorizedRef = useRef(onUnauthorized)

  useEffect(() => {
    unauthorizedRef.current = onUnauthorized
  }, [onUnauthorized])

  // Primera página al cambiar los establecimientos o al reintentar
  useEffect(() => {
    if (!key || !token) return
    let cancelled = false
    getWallNovelties(key.split(','))
      .then(page => {
        if (!cancelled) setFeed(fromPage(token, page))
      })
      .catch(error => {
        if (cancelled) return
        if (isUnauthorized(error)) unauthorizedRef.current()
        else setFeed({ ...EMPTY, token, failed: true })
      })
    return () => {
      cancelled = true
    }
  }, [key, token])

  // Sondeo cada 30 s y al volver la app al frente
  useEffect(() => {
    if (!key || !token) return
    const pullTop = () => {
      if (AppState.currentState !== 'active') return
      getWallNovelties(key.split(','))
        .then(page => {
          setFeed(current => (current.token !== token ? current : current.failed ? fromPage(token, page) : withTopPage(current, page)))
        })
        .catch(error => {
          if (isUnauthorized(error)) unauthorizedRef.current()
        })
    }

    const timer = setInterval(pullTop, POLL_MS)
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') pullTop()
    })
    return () => {
      clearInterval(timer)
      subscription.remove()
    }
  }, [key, token])

  const current = feed.token === token
  const items = current ? feed.items : []

  const refresh = useCallback(() => {
    if (!key || !token || refreshing) return
    const forToken = token
    setRefreshing(true)
    getWallNovelties(key.split(','))
      .then(page => {
        setFeed(state => (state.token !== forToken ? fromPage(forToken, page) : state.failed ? fromPage(forToken, page) : withTopPage(state, page)))
      })
      .catch(error => {
        if (isUnauthorized(error)) unauthorizedRef.current()
      })
      .finally(() => setRefreshing(false))
  }, [key, token, refreshing])

  const loadMore = useCallback(() => {
    if (!key || !current || !feed.next || loadingMore) return
    const forToken = token
    setLoadingMore(true)
    setMoreFailed(false)
    getWallNovelties(key.split(','), feed.next)
      .then(page => {
        setFeed(state => {
          if (state.token !== forToken) return state
          const known = new Set(state.items.map(item => item._id))
          return {
            ...state,
            items: [...state.items, ...page.novelties.filter(item => !known.has(item._id))],
            next: page.next,
            hasMore: page.hasMore,
          }
        })
      })
      .catch(error => {
        if (isUnauthorized(error)) unauthorizedRef.current()
        else setMoreFailed(true)
      })
      .finally(() => setLoadingMore(false))
  }, [key, current, feed.next, loadingMore, token])

  return {
    items,
    loading: Boolean(token) && !current,
    failed: current && feed.failed,
    hasMore: current && feed.hasMore,
    loadingMore,
    moreFailed,
    refreshing,
    refresh,
    loadMore,
    retry: () => setAttempt(value => value + 1),
  }
}
