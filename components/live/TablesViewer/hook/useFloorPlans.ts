import { useCallback, useEffect, useMemo, useState } from 'react'
import { getFloorPlans, type FloorPlan } from '@/ajax/tables.ajax'

/*  LOS CROQUIS DE LOS LOCALES DE QUIEN ENTRA
 *
 *  Adaptación de src/components/TablesViewer/hook/useFloorPlans.ts de insights365.
 *  Trae todos los croquis en una sola petición (GET /local/floor-plans) y los guarda en caché por lista de locales.
 */

type PlansState = { status: 'loading' | 'ready' | 'failed'; plans: Record<string, FloorPlan | null>; retry: () => void }
type Fetched = { key: string; byId: Map<string, FloorPlan> | null }

let cache: { key: string; byId: Map<string, FloorPlan> } | null = null

export function useFloorPlans(ids: string[]): PlansState {
  const key = useMemo(() => [...ids].sort().join(','), [ids])
  const [attempt, setAttempt] = useState(0)
  const [fetched, setFetched] = useState<Fetched | null>(null)

  useEffect(() => {
    if (!key) return
    if (attempt === 0 && cache?.key === key) return
    let alive = true
    getFloorPlans()
      .then(plans => {
        const byId = new Map(plans.filter(plan => plan?.establishment).map(plan => [String(plan.establishment), plan]))
        cache = { key, byId }
        if (alive) setFetched({ key, byId })
      })
      .catch(() => {
        if (alive) setFetched({ key, byId: null })
      })
    return () => {
      alive = false
    }
  }, [key, attempt])

  const retry = useCallback(() => {
    cache = null
    setFetched(null)
    setAttempt(value => value + 1)
  }, [])

  const byId = cache?.key === key ? cache.byId : fetched?.key === key ? fetched.byId : undefined
  return useMemo<PlansState>(() => {
    const list = key ? key.split(',') : []
    if (list.length === 0) return { status: 'ready', plans: {}, retry }
    if (byId === undefined) return { status: 'loading', plans: {}, retry }
    if (byId === null) return { status: 'failed', plans: {}, retry }
    return { status: 'ready', plans: Object.fromEntries(list.map(id => [id, byId.get(id) ?? null])), retry }
  }, [key, byId, retry])
}
